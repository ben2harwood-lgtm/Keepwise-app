# One-off: adds the "AppTests" unit-test target (hosted by App) and a shared "AppTests" scheme to the Xcode project.
# Also shares the App scheme. Run from mobile/: ruby scripts/add-app-tests.rb  (needs: gem install xcodeproj). Safe to re-run.
# CI runs: xcodebuild test -project App.xcodeproj -scheme AppTests -destination 'platform=iOS Simulator,...'
require "xcodeproj"

project_path = File.join(__dir__, "..", "ios", "App", "App.xcodeproj")
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |t| t.name == "App" } or abort("App target missing")

tests = project.targets.find { |t| t.name == "AppTests" }
unless tests
  tests = project.new_target(:unit_test_bundle, "AppTests", :ios, "16.0", nil, :swift)
  group = project.main_group.find_subpath("AppTests", true)
  group.set_source_tree("<group>")
  group.set_path("AppTests")
  Dir.children(File.join(__dir__, "..", "ios", "App", "AppTests")).select { |f| f.end_with?(".swift") }.sort.each do |name|
    tests.add_file_references([group.new_reference(name)])
  end
  tests.add_dependency(app)
  tests.build_configurations.each do |config|
    s = config.build_settings
    s["PRODUCT_BUNDLE_IDENTIFIER"] = "uk.keepwise.app.AppTests"
    s["PRODUCT_NAME"] = "$(TARGET_NAME)"
    s["TEST_HOST"] = "$(BUILT_PRODUCTS_DIR)/App.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/App"
    s["BUNDLE_LOADER"] = "$(TEST_HOST)"
    s["SWIFT_VERSION"] = "5.0"
    s["IPHONEOS_DEPLOYMENT_TARGET"] = "16.0"
    s["TARGETED_DEVICE_FAMILY"] = "1,2"
    s["GENERATE_INFOPLIST_FILE"] = "YES"
    s["CODE_SIGN_STYLE"] = "Automatic"
    s["MARKETING_VERSION"] = "1.0"
    s["CURRENT_PROJECT_VERSION"] = "1"
  end
  project.save
  puts "Added AppTests target"
end

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_test_target(tests)
scheme.set_launch_target(app)
scheme.save_as(project_path, "AppTests", true)
puts "Saved shared AppTests scheme"

# Once any shared scheme exists Xcode stops making one per target, so the App scheme the build step uses is shared too.
app_scheme = Xcodeproj::XCScheme.new
app_scheme.add_build_target(app)
app_scheme.set_launch_target(app)
app_scheme.save_as(project_path, "App", true)
puts "Saved shared App scheme"
