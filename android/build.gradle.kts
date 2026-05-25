allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    project.evaluationDependsOn(":app")
}
subprojects {
    tasks.withType<org.jetbrains.kotlin.gradle.tasks.KotlinCompile>().configureEach {
        compilerOptions {
            val target =
                when (project.name) {
                    "mobile_scanner" -> org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_1_8
                    "tflite_flutter" -> org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_11
                    else -> org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
                }
            jvmTarget.set(target)
        }
    }
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
