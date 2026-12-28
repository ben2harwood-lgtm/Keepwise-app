import { execFileSync } from "node:child_process";
import { X509Certificate, createHash, sign } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** A made-up authority shaped like Apple's: a root, an issuer and a signer. It proves nothing outside these tests. */
export function madeUpApple({ leafPurpose = "1.2.840.113635.100.6.11.1", issuerPurpose = "1.2.840.113635.100.6.2.1", signerName = "Made-up signer", days = "30" } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "kw-apple-"));
  const at = (name: string) => path.join(dir, name);
  const openssl = (...args: string[]) => execFileSync("openssl", args, { stdio: "pipe" });
  for (const name of ["root", "issuer", "leaf"]) openssl("genpkey", "-algorithm", "EC", "-pkeyopt", `ec_paramgen_curve:${name === "leaf" ? "P-256" : "P-384"}`, "-out", at(`${name}.key`));
  openssl("req", "-x509", "-new", "-key", at("root.key"), "-sha384", "-days", "30", "-subj", "/CN=Made-up root", "-out", at("root.pem"));
  writeFileSync(at("issuer.ext"), `basicConstraints=critical,CA:TRUE\n${issuerPurpose}=DER:0500\n`);
  writeFileSync(at("leaf.ext"), `basicConstraints=critical,CA:FALSE\n${leafPurpose}=DER:0500\n`);
  const issue = (name: string, by: string, subject: string, last: string) => {
    openssl("req", "-new", "-key", at(`${name}.key`), "-subj", `/CN=${subject}`, "-out", at(`${name}.csr`));
    openssl("x509", "-req", "-in", at(`${name}.csr`), "-CA", at(`${by}.pem`), "-CAkey", at(`${by}.key`), "-set_serial", "7", "-days", last, "-sha384", "-extfile", at(`${name}.ext`), "-out", at(`${name}.pem`));
  };
  issue("issuer", "root", "Made-up issuer", "30"); issue("leaf", "issuer", signerName, days);
  const certs = ["leaf", "issuer", "root"].map(name => new X509Certificate(readFileSync(at(`${name}.pem`))));
  const x5c = certs.map(cert => cert.raw.toString("base64"));
  const key = readFileSync(at("leaf.key"), "utf8");
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return {
    root: createHash("sha256").update(certs[2].raw).digest("hex"), x5c, key,
    signed(payload: object, header: object = {}, by = key) {
      const text = `${part({ alg: "ES256", x5c, ...header })}.${part(payload)}`;
      return `${text}.${sign("sha256", Buffer.from(text), { key: by, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
    },
  };
}
export type MadeUpApple = ReturnType<typeof madeUpApple>;
