import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.jar.JarFile;

// AABs use JAR signing. Check the leaf certificate on every verified payload entry.
class VerifyBundle {
    public static void main(String[] args) throws Exception {
        String pin = System.getenv("ANDROID_UPLOAD_CERT_SHA256");
        if (pin == null || !pin.matches("(?i)([0-9a-f]{64}|([0-9a-f]{2}:){31}[0-9a-f]{2})")) {
            throw new SecurityException("Missing or invalid ANDROID_UPLOAD_CERT_SHA256");
        }
        byte[] approved = HexFormat.of().parseHex(pin.replace(":", ""));
        var sha256 = MessageDigest.getInstance("SHA-256");
        boolean hasPayload = false;
        try (var bundle = new JarFile(args[0], true)) {
            var entries = bundle.entries();
            while (entries.hasMoreElements()) {
                var entry = entries.nextElement();
                if (entry.isDirectory() || entry.getName().matches(
                        "(?i)META-INF/(MANIFEST\\.MF|[^/]+\\.(SF|RSA|DSA|EC))")) continue;

                // JarFile authenticates the entry only once the stream has been consumed.
                try (var data = bundle.getInputStream(entry)) {
                    data.transferTo(OutputStream.nullOutputStream());
                }
                var signers = entry.getCodeSigners();
                if (signers == null || signers.length != 1) {
                    throw new SecurityException("Expected exactly one signer per bundle entry");
                }
                var leaf = signers[0].getSignerCertPath().getCertificates().get(0);
                if (!MessageDigest.isEqual(approved, sha256.digest(leaf.getEncoded()))) {
                    throw new SecurityException("Bundle signer does not match approved upload certificate");
                }
                hasPayload = true;
            }
        }
        if (!hasPayload) throw new SecurityException("Empty bundle");
    }
}
