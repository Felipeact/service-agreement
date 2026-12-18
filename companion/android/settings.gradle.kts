pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral() // Meta's Wearables Device Access Toolkit (com.meta.wearable:mwdat-*) is published here.
    }
}
rootProject.name = "ServicePactsGlasses"
include(":app")
