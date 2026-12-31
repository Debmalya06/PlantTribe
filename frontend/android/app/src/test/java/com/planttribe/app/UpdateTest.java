package com.planttribe.app;

import static org.junit.Assert.*;
import org.junit.Test;

public class UpdateTest {
    @Test public void onlyNewerDriveBuilds() {
        assertTrue(MainActivity.shouldOffer(2,3,"file_ID-012345"));
        assertFalse(MainActivity.shouldOffer(2,2,"file_ID-012345"));
        assertFalse(MainActivity.shouldOffer(2,1,"file_ID-012345"));
        assertFalse(MainActivity.shouldOffer(2,3,"https://example.org"));
    }
}
