# One-off: adds the "Check with KeepWise" share extension target to the Xcode project.
# Run from mobile/: ruby scripts/add-share-extension.rb  (needs: gem install xcodeproj). Safe to re-run.
require "xcodeproj"

project_path = File.join(__dir__, "..", "ios", "App", "App.xcodeproj")
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |t| t.name == "App" } or abort("App target missing")

if project.targets.any? { |t| t.name == "CheckThis" }
  puts "CheckThis already present"
  exit 0
end

ext = project.new_target(:app_extension, "CheckThis", :ios, "16.0", nil, :swift)
group = project.main_group.find_subpath("CheckThis", true)
group.set_source_tree("<group>")
group.set_path("CheckThis")

%w[ShareViewController.swift SharedInbox.swift].each do |name|
  ref = group.new_reference(name)
  ext.add_file_references([ref])
  app.add_file_references([ref]) if name == "SharedInbox.swift"
end
group.new_reference("Info.plist")
group.new_reference("CheckThis.entitlements")

app_group = project.main_group.find_subpath("App", false)
bridge = app_group.new_reference("KeepWiseBridge.swift")
app.add_file_references([bridge])
app_group.new_reference("App.entitlements")

ext.build_configurations.each do |config|
  s = config.build_settings
  s["PRODUCT_BUNDLE_IDENTIFIER"] = "uk.keepwise.app.CheckThis"
  s["PRODUCT_NAME"] = "$(TARGET_NAME)"
  s["INFOPLIST_FILE"] = "CheckThis/Info.plist"
  s["CODE_SIGN_ENTITLEMENTS"] = "CheckThis/CheckThis.entitlements"
  s["CODE_SIGN_STYLE"] = "Automatic"
  s["SWIFT_VERSION"] = "5.0"
  s["IPHONEOS_DEPLOYMENT_TARGET"] = "16.0"
  s["TARGETED_DEVICE_FAMILY"] = "1,2"
  s["MARKETING_VERSION"] = "1.0"
  s["CURRENT_PROJECT_VERSION"] = "1"
  s["SKIP_INSTALL"] = "YES"
  s["GENERATE_INFOPLIST_FILE"] = "NO"
  s["LD_RUNPATH_SEARCH_PATHS"] = ["$(inherited)", "@executable_path/Frameworks", "@executable_path/../../Frameworks"]
end

app.build_configurations.each do |config|
  config.build_settings["CODE_SIGN_ENTITLEMENTS"] = "App/App.entitlements"
end

embed = app.new_copy_files_build_phase("Embed Foundation Extensions")
embed.symbol_dst_subfolder_spec = :plug_ins
build_file = embed.add_file_reference(ext.product_reference, true)
build_file.settings = { "ATTRIBUTES" => ["RemoveHeadersOnCopy"] }
app.add_dependency(ext)

project.save
puts "Added CheckThis share extension"
