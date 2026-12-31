package com.planttribe;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.beans.factory.annotation.Autowired;

@RestController
class AndroidUpdate {
  record Release(int versionCode, String driveFileId) {}
  private final Release fallback;
  private final DriveReleases drive;

  @Autowired
  AndroidUpdate(@Value("${ANDROID_VERSION_CODE:}") String code,
                @Value("${ANDROID_APK_DRIVE_ID:}") String file, DriveReleases drive) {
    this.drive = drive;
    int version = 0;
    try {
      version = Integer.parseInt(code.trim());
    } catch (NumberFormatException ignored) {
      // Invalid release metadata must never prevent backend startup.
    }
    fallback = version > 0 && file.trim().matches("[A-Za-z0-9_-]{10,128}")
        ? new Release(version, file.trim()) : null;
  }

  @GetMapping("/api/android/update")
  ResponseEntity<Release> latest() {
    Release release = drive.latest(fallback);
    if (release == null) return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
    return ResponseEntity.ok().cacheControl(CacheControl.noStore())
        .header("X-Release-Source", release == fallback ? "fallback" : "drive").body(release);
  }
}
