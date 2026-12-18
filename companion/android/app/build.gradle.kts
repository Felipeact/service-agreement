import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

// Meta's keys come from local.properties (not committed). In Developer Mode both stay "0".
val local = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

android {
    namespace = "com.servicepacts.glasses"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.servicepacts.glasses"
        minSdk = 29 // The toolkit needs Android 10.
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        // The page the app opens. Only this origin may talk to the glasses.
        buildConfigField("String", "WEB_URL", "\"${local.getProperty("servicepacts.webUrl", "https://servicepacts.com/technical-reports")}\"")
        manifestPlaceholders["mwdatApplicationId"] = local.getProperty("mwdat.applicationId", "0")
        manifestPlaceholders["mwdatClientToken"] = local.getProperty("mwdat.clientToken", "0")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation(libs.mwdat.core)
    implementation(libs.mwdat.camera)
    implementation(libs.androidx.activity)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.webkit)
    implementation(libs.androidx.lifecycle.runtime)
    implementation(libs.kotlinx.coroutines.android)
}
