Pod::Spec.new do |s|
  s.name = 'DiaryAlarmsPlugin'
  s.version = '1.0.0'
  s.summary = 'HiMeet native diary alarm bridge'
  s.license = { :type => 'MIT' }
  s.author = 'HiMeet'
  s.homepage = 'https://himeet.online/'
  s.source = { :git => 'https://github.com/serwmwser/serwmwser.github.io.git', :tag => s.version.to_s }
  s.source_files = 'Sources/DiaryAlarmsPlugin/**/*.swift'
  s.ios.deployment_target = '15.0'
  s.swift_version = '5.9'
  s.dependency 'Capacitor'
end
