import Foundation
import Capacitor
import UserNotifications
import SwiftUI
import AlarmKit

@available(iOS 26.0, *)
private struct DiaryAlarmMetadata: AlarmMetadata {}

@objc(DiaryAlarmsPlugin)
public class DiaryAlarmsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "DiaryAlarmsPlugin"
    public let jsName = "DiaryAlarms"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAuthorization", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private let storageKey = "himeet.diary.nativeAlarms"

    @objc public func status(_ call: CAPPluginCall) {
        if #available(iOS 26.0, *) {
            Task {
                let state = AlarmManager.shared.authorizationState
                let notifications = await UNUserNotificationCenter.current().notificationSettings()
                call.resolve([
                    "platform": "ios",
                    "alarmKitAvailable": true,
                    "alarmKitAuthorized": state == .authorized,
                    "notificationsAllowed": notifications.authorizationStatus == .authorized ||
                        notifications.authorizationStatus == .provisional
                ])
            }
        } else {
            Task {
                let settings = await UNUserNotificationCenter.current().notificationSettings()
                call.resolve([
                    "platform": "ios",
                    "alarmKitAvailable": false,
                    "alarmKitAuthorized": false,
                    "notificationsAllowed": settings.authorizationStatus == .authorized ||
                        settings.authorizationStatus == .provisional
                ])
            }
        }
    }

    @objc public func requestAuthorization(_ call: CAPPluginCall) {
        Task {
            if #available(iOS 26.0, *) {
                do {
                    let state = try await AlarmManager.shared.requestAuthorization()
                    call.resolve(["alarmKitAuthorized": state == .authorized])
                } catch {
                    call.reject("alarmkit_authorization_failed", nil, error)
                }
            } else {
                do {
                    let granted = try await UNUserNotificationCenter.current()
                        .requestAuthorization(options: [.alert, .sound, .badge])
                    call.resolve(["alarmKitAuthorized": false, "notificationsAllowed": granted])
                } catch {
                    call.reject("notification_authorization_failed", nil, error)
                }
            }
        }
    }

    @objc public func sync(_ call: CAPPluginCall) {
        guard let alarms = call.getArray("alarms") as? [[String: Any]] else {
            call.reject("alarms_required")
            return
        }
        let previous = UserDefaults.standard.array(forKey: storageKey) as? [[String: Any]] ?? []
        UserDefaults.standard.set(alarms, forKey: storageKey)
        Task {
            do {
                let result = try await apply(alarms, replacing: previous)
                call.resolve(result)
            } catch {
                call.reject("alarm_sync_failed", nil, error)
            }
        }
    }

    @objc public func clear(_ call: CAPPluginCall) {
        let previous = UserDefaults.standard.array(forKey: storageKey) as? [[String: Any]] ?? []
        UserDefaults.standard.removeObject(forKey: storageKey)
        Task {
            let identifiers = previous.compactMap { $0["id"] as? String }.map { "himeet-diary-" + $0 }
            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: identifiers)
            if #available(iOS 26.0, *) {
                for id in previous.compactMap({ ($0["id"] as? String).flatMap(UUID.init(uuidString:)) }) {
                    try? AlarmManager.shared.cancel(id: id)
                }
            }
            call.resolve()
        }
    }

    public override func load() {
        super.load()
        guard let alarms = UserDefaults.standard.array(forKey: storageKey) as? [[String: Any]] else { return }
        Task { _ = try? await apply(alarms, replacing: alarms) }
    }

    private func apply(_ alarms: [[String: Any]], replacing previous: [[String: Any]]) async throws -> [String: Any] {
        let oldNotificationIDs = previous.compactMap { $0["id"] as? String }.map { "himeet-diary-" + $0 }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: oldNotificationIDs)
        if #available(iOS 26.0, *) {
            for id in previous.compactMap({ ($0["id"] as? String).flatMap(UUID.init(uuidString:)) }) {
                try? AlarmManager.shared.cancel(id: id)
            }
        }
        var scheduled = 0
        var alarmKitCount = 0
        var fallbackCount = 0
        var notificationAuthorizationRequired = false
        let center = UNUserNotificationCenter.current()

        if #available(iOS 26.0, *), AlarmManager.shared.authorizationState == .authorized {
            for item in alarms {
                guard let idText = item["id"] as? String,
                      let id = UUID(uuidString: idText),
                      let label = item["label"] as? String else { continue }
                let repeatDaily = (item["repeatDaily"] as? Bool) ?? false
                let zoneName = item["timeZone"] as? String ?? TimeZone.current.identifier
                if repeatDaily && TimeZone(identifier: zoneName)?.identifier != TimeZone.current.identifier {
                    let settings = await center.notificationSettings()
                    guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else {
                        notificationAuthorizationRequired = true
                        continue
                    }
                    let content = UNMutableNotificationContent()
                    content.title = "HiMeet"
                    content.body = label
                    content.sound = .default
                    let parts = (item["timeOfDay"] as? String ?? "00:00").split(separator: ":").compactMap { Int($0) }
                    guard parts.count == 2 else { continue }
                    var components = DateComponents()
                    components.hour = parts[0]
                    components.minute = parts[1]
                    components.timeZone = TimeZone(identifier: zoneName)
                    try await center.add(UNNotificationRequest(
                        identifier: "himeet-diary-" + idText,
                        content: content,
                        trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: true)
                    ))
                    scheduled += 1
                    fallbackCount += 1
                    continue
                }
                let alert = AlarmPresentation.Alert(
                    title: LocalizedStringResource(stringLiteral: label),
                    stopButton: AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.fill")
                )
                let attributes = AlarmAttributes(
                    presentation: AlarmPresentation(alert: alert),
                    metadata: DiaryAlarmMetadata(),
                    tintColor: Color.blue
                )
                let configuration: AlarmManager.AlarmConfiguration<DiaryAlarmMetadata>
                if repeatDaily,
                   let time = item["timeOfDay"] as? String {
                    let parts = time.split(separator: ":").compactMap { Int($0) }
                    guard parts.count == 2 else { continue }
                    let schedule = Alarm.Schedule.relative(.init(
                        time: .init(hour: parts[0], minute: parts[1]),
                        repeats: .weekly([.monday, .tuesday, .wednesday, .thursday, .friday, .saturday, .sunday])
                    ))
                    configuration = .alarm(schedule: schedule, attributes: attributes, stopIntent: nil, secondaryIntent: nil, sound: .default)
                } else if let millis = item["nextFireAt"] as? Double {
                    configuration = .alarm(schedule: .fixed(Date(timeIntervalSince1970: millis / 1000)),
                                            attributes: attributes, stopIntent: nil, secondaryIntent: nil, sound: .default)
                } else { continue }
                try await AlarmManager.shared.schedule(id: id, configuration: configuration)
                scheduled += 1
                alarmKitCount += 1
            }
        } else {
            let settings = await center.notificationSettings()
            guard settings.authorizationStatus == .authorized ||
                    settings.authorizationStatus == .provisional else {
                return ["scheduled": 0, "alarmKit": 0, "fallback": 0, "authorizationRequired": true]
            }
            for item in alarms {
                guard let id = item["id"] as? String,
                      let label = item["label"] as? String,
                      let millis = item["nextFireAt"] as? Double else { continue }
                let content = UNMutableNotificationContent()
                content.title = "HiMeet"
                content.body = label
                content.sound = .default
                let date = Date(timeIntervalSince1970: millis / 1000)
                let repeatDaily = (item["repeatDaily"] as? Bool) == true
                var components = Calendar.current.dateComponents(
                    repeatDaily ? [.hour, .minute, .second] : [.year, .month, .day, .hour, .minute, .second],
                    from: date
                )
                if let zoneName = item["timeZone"] as? String {
                    components.timeZone = TimeZone(identifier: zoneName)
                }
                let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: repeatDaily)
                try await center.add(UNNotificationRequest(identifier: "himeet-diary-" + id, content: content, trigger: trigger))
                scheduled += 1
                fallbackCount += 1
            }
        }
        return ["scheduled": scheduled, "alarmKit": alarmKitCount, "fallback": fallbackCount,
                "authorizationRequired": notificationAuthorizationRequired]
    }
}
