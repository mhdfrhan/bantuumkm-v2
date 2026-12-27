Pod::Spec.new do |s|
  s.name           = 'AlatKasir'
  s.version        = '1.0.0'
  s.summary        = 'Printer struk Bluetooth dan alat kecil buat kasir BantuUMKM'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'BantuUMKM'
  s.homepage       = 'https://bantuumkm.id'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
end
