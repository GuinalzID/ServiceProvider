/*! https://github.com/GuinalzID/ServiceProvider · MPL-2.0 https://mozilla.org/MPL/2.0/
jose 6.3.1
The MIT License (MIT)

Copyright (c) 2018 Filip Skokan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/cadastro.mjs
function exigir(ok, campo) {
  if (!ok) throw Error("Cadastro inv\xE1lido em " + campo);
}
function perfilOperacional(d) {
  const base = "https://id.guinalz.com";
  return d.ambiente === "producao" && d.cliente === d.produto && (d.produto === "livrame" && d.retorno === "https://www.livra.me/" || d.produto === "lucrodebordo" && d.retorno === "https://lucrodebordo.jcem.pro/") && d.emissor === base && d.api === base && d.portal === base && !d.indicacoes && Array.isArray(d.chaves?.keys) && d.chaves.keys.length > 0 && d.chaves.keys.every(
    (k) => k?.kty === "RSA" && k.e === "AQAB" && typeof k.kid === "string" && /^[\w.-]{1,100}$/.test(k.kid) && typeof k.n === "string" && /^[\w-]{342,}$/.test(k.n) && (!k.alg || k.alg === "RS256") && (!k.use || k.use === "sig") && !["p", "q", "d", "dp", "dq", "qi", "oth"].some(
      (x) => Object.hasOwn(k, x)
    )
  ) && new Set(d.chaves.keys.map((k) => k.kid)).size === d.chaves.keys.length;
}
function capacidades({ franquia = false, modalidades }) {
  exigir(typeof franquia === "boolean", "franquia");
  exigir(Array.isArray(modalidades) && modalidades.length > 0, "modalidades");
  const lista = [...modalidades];
  exigir(
    new Set(lista).size === lista.length && lista.every((m) => ["gratuito", "assinatura", "apoio"].includes(m)),
    "modalidades"
  );
  return { franquia, modalidades: lista };
}
function semPrazoLocal(d) {
  exigir(!("maxAge" in d || "max_age" in d), "maxAge/max_age");
}

// node_modules/jose/dist/webapi/lib/buffer_utils.js
var encoder = new TextEncoder();
var decoder = new TextDecoder();
var strictDecoder = new TextDecoder("utf-8", { fatal: true });
var UINT32_RANGE = 2 ** 32;
function concat(...buffers) {
  const size = buffers.reduce((acc, { length }) => acc + length, 0), buf = new Uint8Array(size);
  let i = 0;
  for (const buffer of buffers)
    buf.set(buffer, i), i += buffer.length;
  return buf;
}
var NON_ASCII = /[^\x00-\x7f]/;
function encode(string) {
  if (typeof string == "string" && string.length >= 128) {
    if (NON_ASCII.test(string))
      throw new TypeError("non-ASCII string encountered in encode()");
    return encoder.encode(string);
  }
  const bytes = new Uint8Array(string.length);
  for (let i = 0; i < string.length; i++) {
    const code = string.charCodeAt(i);
    if (code > 127)
      throw new TypeError("non-ASCII string encountered in encode()");
    bytes[i] = code;
  }
  return bytes;
}
function encodeBase64(input, url = false) {
  if (Uint8Array.prototype.toBase64)
    return input.toBase64({ alphabet: url ? "base64url" : "base64", omitPadding: url });
  const CHUNK_SIZE = 32768, arr = [];
  for (let i = 0; i < input.length; i += CHUNK_SIZE)
    arr.push(String.fromCharCode.apply(null, input.subarray(i, i + CHUNK_SIZE)));
  const encoded = btoa(arr.join(""));
  return url ? encoded.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_") : encoded;
}
function decodeBase64(encoded, url = false) {
  if (Uint8Array.fromBase64)
    return Uint8Array.fromBase64(encoded, { alphabet: url ? "base64url" : "base64" });
  if (url) {
    if (encoded.includes("+") || encoded.includes("/"))
      throw new TypeError("Invalid base64url");
    encoded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  }
  const binary = atob(encoded), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// node_modules/jose/dist/webapi/util/errors.js
var JOSEError = class extends Error {
  static code = "ERR_JOSE_GENERIC";
  code = "ERR_JOSE_GENERIC";
  constructor(message2, options) {
    super(message2, options), this.name = this.constructor.name, Error.captureStackTrace?.(this, this.constructor);
  }
};
var JWTClaimValidationFailed = class extends JOSEError {
  static code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
  code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
  claim;
  reason;
  payload;
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } }), this.claim = claim, this.reason = reason, this.payload = payload;
  }
};
var JWTExpired = class extends JOSEError {
  static code = "ERR_JWT_EXPIRED";
  code = "ERR_JWT_EXPIRED";
  claim;
  reason;
  payload;
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } }), this.claim = claim, this.reason = reason, this.payload = payload;
  }
};
var JOSEAlgNotAllowed = class extends JOSEError {
  static code = "ERR_JOSE_ALG_NOT_ALLOWED";
  code = "ERR_JOSE_ALG_NOT_ALLOWED";
};
var JOSENotSupported = class extends JOSEError {
  static code = "ERR_JOSE_NOT_SUPPORTED";
  code = "ERR_JOSE_NOT_SUPPORTED";
};
var JWSInvalid = class extends JOSEError {
  static code = "ERR_JWS_INVALID";
  code = "ERR_JWS_INVALID";
};
var JWTInvalid = class extends JOSEError {
  static code = "ERR_JWT_INVALID";
  code = "ERR_JWT_INVALID";
};
var JWKSInvalid = class extends JOSEError {
  static code = "ERR_JWKS_INVALID";
  code = "ERR_JWKS_INVALID";
};
var JWKSNoMatchingKey = class extends JOSEError {
  static code = "ERR_JWKS_NO_MATCHING_KEY";
  code = "ERR_JWKS_NO_MATCHING_KEY";
  constructor(message2 = "no applicable key found in the JSON Web Key Set", options) {
    super(message2, options);
  }
};
var JWKSMultipleMatchingKeys = class extends JOSEError {
  [Symbol.asyncIterator] = async function* () {
  };
  static code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
  code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
  constructor(message2 = "multiple matching keys found in the JSON Web Key Set", options) {
    super(message2, options);
  }
};
var JWSSignatureVerificationFailed = class extends JOSEError {
  static code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
  code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
  constructor(message2 = "signature verification failed", options) {
    super(message2, options);
  }
};

// node_modules/jose/dist/webapi/util/base64url.js
var base64url_exports = {};
__export(base64url_exports, {
  decode: () => decode,
  encode: () => encode2
});
var invalid = "The input to be decoded is not correctly encoded.";
function decode(input) {
  try {
    return decodeBase64(typeof input == "string" ? input : decoder.decode(input), true);
  } catch (cause) {
    throw new TypeError(invalid, { cause });
  }
}
function encode2(input) {
  return encodeBase64(typeof input == "string" ? encoder.encode(input) : input, true);
}

// node_modules/jose/dist/webapi/lib/validate.js
function isObject(input) {
  if (typeof input != "object" || input === null || Object.prototype.toString.call(input) !== "[object Object]")
    return false;
  const prototype = Object.getPrototypeOf(input);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}
function isJwkSet(input) {
  return isObject(input) && Array.isArray(input.keys) && Array.from(input.keys).every(isObject);
}
function isDisjoint(...headers) {
  const parameters = /* @__PURE__ */ new Set();
  for (const header of headers)
    if (header)
      for (const parameter of Object.keys(header)) {
        if (parameters.has(parameter))
          return false;
        parameters.add(parameter);
      }
  return true;
}
function decodeBase64url(value, label, ErrorClass) {
  try {
    return decode(value);
  } catch (cause) {
    throw new ErrorClass(`Failed to base64url decode the ${label}`, { cause });
  }
}
function encodeAsciiMember(value, label, ErrorClass) {
  try {
    return encode(value);
  } catch (cause) {
    throw new ErrorClass(`The ${label} is not a valid base64url string`, { cause });
  }
}
function parseJoseHeader(encodedProtectedHeader, ErrorClass, message2) {
  let parsed;
  try {
    parsed = JSON.parse(strictDecoder.decode(decode(encodedProtectedHeader)));
  } catch (cause) {
    throw new ErrorClass(message2, { cause });
  }
  if (!isObject(parsed))
    throw new ErrorClass(message2);
  return parsed;
}
var JWS_RECOGNIZED = { __proto__: null, b64: true };
function validateAlgorithms(option, algorithms) {
  if (algorithms !== void 0 && (!Array.isArray(algorithms) || algorithms.some((s) => typeof s != "string")))
    throw new TypeError(`"${option}" option must be an array of strings`);
  return algorithms === void 0 ? void 0 : new Set(algorithms);
}
function validateCrit(Err, recognizedDefault, recognizedOption, protectedHeader, joseHeader) {
  if (joseHeader.crit !== void 0 && protectedHeader?.crit === void 0)
    throw new Err('"crit" (Critical) Header Parameter MUST be integrity protected');
  if (!protectedHeader || protectedHeader.crit === void 0)
    return [];
  if (!Array.isArray(protectedHeader.crit) || protectedHeader.crit.length === 0 || protectedHeader.crit.some((input) => typeof input != "string" || input.length === 0))
    throw new Err('"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present');
  const recognized = recognizedOption === void 0 ? recognizedDefault : { __proto__: null, ...recognizedOption, ...recognizedDefault };
  for (const parameter of protectedHeader.crit) {
    if (!(parameter in recognized))
      throw new JOSENotSupported(`Extension Header Parameter "${parameter}" is not recognized`);
    if (!Object.hasOwn(joseHeader, parameter) || joseHeader[parameter] === void 0)
      throw new Err(`Extension Header Parameter "${parameter}" is missing`);
    if (recognized[parameter] && (!Object.hasOwn(protectedHeader, parameter) || protectedHeader[parameter] === void 0))
      throw new Err(`Extension Header Parameter "${parameter}" MUST be integrity protected`);
  }
  return protectedHeader.crit;
}
function validateB64(protectedHeader, extensions) {
  if (extensions.includes("b64")) {
    const b64 = protectedHeader.b64;
    if (typeof b64 != "boolean")
      throw new JWSInvalid('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
    return b64;
  }
  return true;
}

// node_modules/jose/dist/webapi/lib/key.js
var tag = (key) => key[Symbol.toStringTag];
var jwkMatchesOp = (entry, key, usage) => {
  const { alg } = entry;
  if (key.use !== void 0) {
    const expected = usage === "sign" || usage === "verify" ? "sig" : "enc";
    if (key.use !== expected)
      throw new TypeError(`Invalid key for this operation, its "use" must be "${expected}" when present`);
  }
  if (key.kty === "AKP" && key.alg === void 0)
    throw new TypeError('missing "alg" (Algorithm) Parameter value');
  if (key.alg !== void 0 && key.alg !== alg)
    throw new TypeError(`Invalid key for this operation, its "alg" must be "${alg}" when present`);
  if (Array.isArray(key.key_ops)) {
    const expectedKeyOp = usage === "encrypt" || usage === "decrypt" ? entry.ops?.[usage === "encrypt" ? 0 : 1] : usage;
    if (expectedKeyOp && !key.key_ops.includes(expectedKeyOp))
      throw new TypeError(`Invalid key for this operation, its "key_ops" must include "${expectedKeyOp}" when present`);
  }
};
async function prepareKey(entry, key, usage) {
  const { alg, secret } = entry, requiresPrivateKey = usage === "decrypt" || usage === "sign";
  if (secret && key instanceof Uint8Array)
    return key;
  let normalized, keyObject;
  if (isObject(key)) {
    if (normalized = normalizeJwk(key), typeof normalized.kty != "string")
      throw invalidKeyType(alg, key, secret);
    if (!(secret ? normalized.kty === "oct" && typeof normalized.k == "string" : normalized.kty !== "oct" && (requiresPrivateKey ? normalized.kty === "AKP" && typeof normalized.priv == "string" || typeof normalized.d == "string" : normalized.d === void 0 && normalized.priv === void 0)))
      throw new TypeError(secret ? 'JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present' : `JSON Web Key for this operation must be a ${requiresPrivateKey ? "private" : "public"} JWK`);
    if (jwkMatchesOp(entry, normalized, usage), normalized.kty === "oct")
      return decode(normalized.k);
    if (!Object.isFrozen(key)) {
      const { key_ops } = key;
      Array.isArray(key_ops) && Object.freeze(key_ops), Object.freeze(key);
    }
  } else {
    if (!isKeyLike(key))
      throw invalidKeyType(alg, key, secret);
    const expectedType = secret ? "secret" : requiresPrivateKey ? "private" : "public";
    if (key.type !== expectedType && (secret || ["secret", "public", "private"].includes(key.type)))
      throw new TypeError(`${tag(key)} instances must be of type "${expectedType}" for the ${alg} algorithm`);
    if (isCryptoKey(key))
      return key;
    if (keyObject = key, keyObject.type === "secret")
      return keyObject.export();
  }
  cache ||= /* @__PURE__ */ new WeakMap();
  const cacheKey = key;
  let cached = cache.get(cacheKey);
  if (cached?.[alg])
    return cached[alg];
  if (cached || cache.set(cacheKey, cached = {}), keyObject && typeof keyObject.toCryptoKey == "function") {
    const isPublic = keyObject.type === "public", crv = nist[keyObject.asymmetricKeyDetails?.namedCurve], params = entry.resolve?.({ crv, asymmetricKeyType: keyObject.asymmetricKeyType }) ?? entry.subtle;
    return cached[alg] = keyObject.toCryptoKey(params, isPublic, entry.usages[isPublic ? 0 : 1]);
  }
  return normalized ??= keyObject.export({ format: "jwk" }), normalized.alg = alg, cached[alg] = await jwkToKey(entry, normalized);
}
var cache;
var nist = {
  __proto__: null,
  prime256v1: "P-256",
  secp384r1: "P-384",
  secp521r1: "P-521"
};
var isCryptoKey = (key) => {
  if (key?.[Symbol.toStringTag] === "CryptoKey")
    return true;
  try {
    return key instanceof CryptoKey;
  } catch {
    return false;
  }
};
var isKeyObject = (key) => key?.[Symbol.toStringTag] === "KeyObject";
var isKeyLike = (key) => isCryptoKey(key) || isKeyObject(key);
function message(msg, actual, ...types) {
  if (types.length > 2) {
    const last = types.pop();
    msg += `one of type ${types.join(", ")}, or ${last}.`;
  } else types.length === 2 ? msg += `one of type ${types[0]} or ${types[1]}.` : msg += `of type ${types[0]}.`;
  return actual == null ? msg += ` Received ${actual}` : typeof actual == "function" && actual.name ? msg += ` Received function ${actual.name}` : typeof actual == "object" && actual != null && actual.constructor?.name && (msg += ` Received an instance of ${actual.constructor.name}`), msg;
}
function invalidKeyType(alg, actual, secret) {
  const types = ["CryptoKey", "KeyObject", "JSON Web Key"];
  return secret && types.push("Uint8Array"), new TypeError(message(`Key for the ${alg} algorithm must be `, actual, ...types));
}
var unusable = (name, prop = "algorithm.name") => new TypeError(`CryptoKey does not support this operation, its ${prop} must be ${name}`);
function checkUsage(key, usage) {
  if (usage && !key.usages.includes(usage))
    throw new TypeError(`CryptoKey does not support this operation, its usages must include ${usage}.`);
}
function checkModulusLength(alg, key) {
  const { modulusLength } = key.algorithm;
  if (typeof modulusLength != "number" || modulusLength < 2048)
    throw new TypeError(`${alg} requires key modulusLength to be 2048 bits or larger`);
}
function checkCryptoKey(key, expected, usage) {
  const algorithm = key.algorithm;
  if (algorithm.name !== expected.name)
    throw unusable(expected.name);
  if (expected.hash && algorithm.hash?.name !== expected.hash)
    throw unusable(expected.hash, "algorithm.hash");
  if (expected.namedCurve && algorithm.namedCurve !== expected.namedCurve)
    throw unusable(expected.namedCurve, "algorithm.namedCurve");
  if (expected.length !== void 0 && algorithm.length !== expected.length)
    throw unusable(expected.length, "algorithm.length");
  checkUsage(key, usage);
}
function snapshotJwk(jwk) {
  return { __proto__: null, ...jwk };
}
function normalizeJwk(jwk) {
  const normalized = snapshotJwk(jwk);
  if (normalized.ext !== void 0 && typeof normalized.ext != "boolean")
    throw new TypeError('"ext" (Extractable) Parameter must be a boolean');
  if (normalized.key_ops !== void 0) {
    const value = normalized.key_ops, keyOps = Array.isArray(value) ? [...value] : void 0;
    if (!keyOps || keyOps.some((operation) => typeof operation != "string") || new Set(keyOps).size !== keyOps.length)
      throw new TypeError('"key_ops" (Key Operations) Parameter must be an array of unique strings');
    normalized.key_ops = keyOps;
  }
  return normalized;
}
async function jwkToKey(entry, jwk, extractable) {
  if (!entry.kty.includes(jwk.kty))
    throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
  const algorithm = entry.resolve?.({ kty: jwk.kty, crv: jwk.crv }) ?? entry.subtle, isPrivate = !!(jwk.d || jwk.priv), keyData = { ...jwk, ext: extractable ?? jwk.ext };
  return keyData.kty !== "AKP" && delete keyData.alg, delete keyData.use, crypto.subtle.importKey("jwk", keyData, algorithm, keyData.ext ?? !isPrivate, jwk.key_ops ?? entry.usages[isPrivate ? 1 : 0]);
}
async function rawKey(key, expected, usage, extractable = false) {
  return key instanceof Uint8Array && (key = await crypto.subtle.importKey("raw", key, expected, extractable, [usage])), checkCryptoKey(key, expected, usage), key;
}

// node_modules/jose/dist/webapi/lib/key_descriptor.js
function table(entries) {
  const out = { __proto__: null };
  for (const alg in entries)
    out[alg] = { ...entries[alg], alg };
  return out;
}

// node_modules/jose/dist/webapi/lib/jws_algorithms.js
var sig = [["verify"], ["sign"]];
function hmac(bits) {
  const subtle = { name: "HMAC", hash: `SHA-${bits}` };
  return { kty: ["oct"], secret: true, subtle, signing: subtle, usages: sig };
}
function rsa(bits, saltLength) {
  const subtle = { name: saltLength ? "RSA-PSS" : "RSASSA-PKCS1-v1_5", hash: `SHA-${bits}` };
  return {
    kty: ["RSA"],
    subtle,
    signing: saltLength ? { ...subtle, saltLength } : subtle,
    usages: sig,
    minRsaBits: 2048
  };
}
function ecdsa(crv, bits) {
  return {
    kty: ["EC"],
    crv,
    rawKeyFormats: ["raw"],
    subtle: { name: "ECDSA", namedCurve: crv },
    signing: { name: "ECDSA", hash: `SHA-${bits}` },
    usages: sig
  };
}
function eddsa() {
  const subtle = { name: "Ed25519" };
  return {
    kty: ["OKP"],
    crv: "Ed25519",
    rawKeyFormats: ["raw"],
    subtle,
    signing: subtle,
    usages: sig
  };
}
function mldsa(parameterSet) {
  const subtle = { name: `ML-DSA-${parameterSet}` };
  return {
    kty: ["AKP"],
    rawKeyFormats: ["raw-public", "raw-seed"],
    subtle,
    signing: subtle,
    usages: sig
  };
}
var JWS = table({
  HS256: hmac(256),
  HS384: hmac(384),
  HS512: hmac(512),
  RS256: rsa(256),
  RS384: rsa(384),
  RS512: rsa(512),
  PS256: rsa(256, 32),
  PS384: rsa(384, 48),
  PS512: rsa(512, 64),
  ES256: ecdsa("P-256", 256),
  ES384: ecdsa("P-384", 384),
  ES512: ecdsa("P-521", 512),
  EdDSA: eddsa(),
  Ed25519: eddsa(),
  "ML-DSA-44": mldsa(44),
  "ML-DSA-65": mldsa(65),
  "ML-DSA-87": mldsa(87)
});
function jwsAlgorithm(alg) {
  const entry = typeof alg == "string" ? JWS[alg] : void 0;
  if (!entry)
    throw new JOSENotSupported(`alg ${alg} is not supported either by JOSE or your javascript runtime`);
  return entry;
}

// node_modules/jose/dist/webapi/lib/jws_verify.js
function prepareVerify(options) {
  return [options && validateAlgorithms("algorithms", options.algorithms), options?.crit];
}
function parseProtectedHeader(encodedProtectedHeader) {
  return encodedProtectedHeader === void 0 ? {} : parseJoseHeader(encodedProtectedHeader, JWSInvalid, "JWS Protected Header is invalid");
}
function encodeCompactUnencodedPayload(payload) {
  try {
    return encode(payload);
  } catch (cause) {
    throw new JWSInvalid("JWS Compact Serialization payload must use only ASCII characters", {
      cause
    });
  }
}
async function verifySignature(jws, shared, key, encodeUnencodedPayload, parsedProtected) {
  const { protected: encodedProtectedHeader, header, payload: inputPayload } = jws, protectedHeader = parsedProtected ?? parseProtectedHeader(encodedProtectedHeader);
  if (!isDisjoint(protectedHeader, header))
    throw new JWSInvalid("JWS Protected and JWS Unprotected Header Parameter names must be disjoint");
  const joseHeader = { ...protectedHeader, ...header }, b64 = validateB64(protectedHeader, validateCrit(JWSInvalid, JWS_RECOGNIZED, shared[1], protectedHeader, joseHeader)), { alg } = joseHeader;
  if (typeof alg != "string" || !alg)
    throw new JWSInvalid('JWS "alg" (Algorithm) Header Parameter missing or invalid');
  if (shared[0] && !shared[0].has(alg))
    throw new JOSEAlgNotAllowed('"alg" (Algorithm) Header Parameter value not allowed');
  if (b64) {
    if (typeof inputPayload != "string")
      throw new JWSInvalid("JWS Payload must be a string");
  } else if (typeof inputPayload != "string" && !(inputPayload instanceof Uint8Array))
    throw new JWSInvalid("JWS Payload must be a string or an Uint8Array instance");
  const signingPayload = b64 || typeof inputPayload != "string" ? inputPayload : encodeUnencodedPayload(inputPayload);
  let resolvedKey = false;
  typeof key == "function" && (key = await key(structuredClone(protectedHeader), structuredClone(jws)), resolvedKey = true);
  const entry = jwsAlgorithm(alg), signingInput = concat(encodedProtectedHeader !== void 0 ? encode(encodedProtectedHeader) : new Uint8Array(), encode("."), typeof signingPayload == "string" ? shared[2] ??= encodeAsciiMember(signingPayload, "payload", JWSInvalid) : signingPayload), signature = decodeBase64url(jws.signature, "signature", JWSInvalid), verificationKey = await prepareKey(entry, key, "verify"), cryptoKey = await rawKey(verificationKey, entry.subtle, "verify");
  entry.minRsaBits && checkModulusLength(entry.alg, cryptoKey);
  let verified = false;
  try {
    verified = await crypto.subtle.verify(entry.signing, cryptoKey, signature, signingInput);
  } catch (cause) {
    throw new JWSSignatureVerificationFailed(void 0, { cause });
  }
  if (!verified)
    throw new JWSSignatureVerificationFailed();
  const result = { payload: typeof signingPayload == "string" ? decodeBase64url(signingPayload, "payload", JWSInvalid) : signingPayload };
  return encodedProtectedHeader !== void 0 && (result.protectedHeader = protectedHeader), header !== void 0 && (result.unprotectedHeader = header), resolvedKey ? [{ ...result, key: verificationKey }, b64] : [result, b64];
}
async function verifyCompact(jws, shared, key) {
  if (jws instanceof Uint8Array && (jws = decoder.decode(jws)), typeof jws != "string")
    throw new JWSInvalid("Compact JWS must be a string or Uint8Array");
  const { 0: protectedHeader, 1: payload, 2: signature, length } = jws.split(".");
  if (length !== 3)
    throw new JWSInvalid("Invalid Compact JWS");
  return verifySignature({ payload, protected: protectedHeader, signature }, shared, key, encodeCompactUnencodedPayload);
}

// node_modules/jose/dist/webapi/lib/jwt_claims_set.js
var epoch = (date) => Math.floor(date.getTime() / 1e3);
var multipliers = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
  w: 604800,
  y: 31557600
};
var REGEX = /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i;
var checkFailed = "check_failed";
function invalidDuration() {
  throw new TypeError("Invalid time period format");
}
function secs(str) {
  typeof str != "string" && invalidDuration();
  const matched = REGEX.exec(str);
  (!matched || matched[4] && matched[1]) && invalidDuration();
  const value = parseFloat(matched[2]), durationSeconds = Math.round(value * multipliers[matched[3][0].toLowerCase()]);
  return Number.isFinite(durationSeconds) || invalidDuration(), matched[1] === "-" || matched[4]?.toLowerCase() === "ago" ? -durationSeconds : durationSeconds;
}
function validateInput(label, input) {
  if (!Number.isFinite(input))
    throw new TypeError(`Invalid ${label} input`);
  return input;
}
var normalizeTyp = (value) => {
  const normalized = value.toLowerCase();
  return value.includes("/") ? normalized : `application/${normalized}`;
};
var checkAudiencePresence = (audPayload, audOption) => {
  if (typeof audOption == "string")
    audOption = [audOption];
  else if (!Array.isArray(audOption))
    return false;
  return typeof audPayload == "string" ? audOption.includes(audPayload) : Array.isArray(audPayload) ? audOption.some((aud) => typeof aud == "string" && audPayload.includes(aud)) : false;
};
function validateNumericDate(claimsSet, claim, required = false) {
  const value = claimsSet[claim];
  if (!(value === void 0 && !required)) {
    if (typeof value != "number")
      throw new JWTClaimValidationFailed(`"${claim}" claim must be a number`, claimsSet, claim, "invalid");
    return value;
  }
}
function unexpectedClaim(claimsSet, claim) {
  throw new JWTClaimValidationFailed(`unexpected "${claim}" claim value`, claimsSet, claim, checkFailed);
}
function validateClaimsSet(protectedHeader, claimsSetBytes, options = {}) {
  let claimsSet;
  try {
    claimsSet = JSON.parse(strictDecoder.decode(claimsSetBytes));
  } catch (cause) {
    throw new JWTInvalid("JWT Claims Set must be a top-level JSON object", { cause });
  }
  if (!isObject(claimsSet))
    throw new JWTInvalid("JWT Claims Set must be a top-level JSON object");
  const { typ } = options;
  if (typ !== void 0 && (typeof protectedHeader.typ != "string" || normalizeTyp(protectedHeader.typ) !== normalizeTyp(typ)))
    throw new JWTClaimValidationFailed('unexpected "typ" JWT header value', claimsSet, "typ", checkFailed);
  const { requiredClaims = [], issuer, subject, audience, maxTokenAge } = options, presenceCheck = [...requiredClaims];
  maxTokenAge !== void 0 && presenceCheck.push("iat"), audience !== void 0 && presenceCheck.push("aud"), subject !== void 0 && presenceCheck.push("sub"), issuer !== void 0 && presenceCheck.push("iss");
  for (const claim of new Set(presenceCheck.reverse()))
    if (!Object.hasOwn(claimsSet, claim))
      throw new JWTClaimValidationFailed(`missing required "${claim}" claim`, claimsSet, claim, "missing");
  issuer !== void 0 && !(Array.isArray(issuer) ? issuer : [issuer]).includes(claimsSet.iss) && unexpectedClaim(claimsSet, "iss"), subject !== void 0 && claimsSet.sub !== subject && unexpectedClaim(claimsSet, "sub"), audience !== void 0 && !checkAudiencePresence(claimsSet.aud, audience) && unexpectedClaim(claimsSet, "aud");
  const { clockTolerance } = options;
  let tolerance = 0;
  if (typeof clockTolerance == "string")
    tolerance = secs(clockTolerance);
  else if (clockTolerance !== void 0) {
    if (typeof clockTolerance != "number")
      throw new TypeError("Invalid clockTolerance option type");
    tolerance = clockTolerance;
  }
  if (validateInput("clockTolerance option", tolerance), tolerance < 0)
    throw new TypeError("Invalid clockTolerance option input");
  const { currentDate } = options, now = validateInput("currentDate option", epoch(currentDate === void 0 ? /* @__PURE__ */ new Date() : currentDate)), iat = validateNumericDate(claimsSet, "iat", maxTokenAge !== void 0), nbf = validateNumericDate(claimsSet, "nbf");
  if (nbf !== void 0 && nbf > now + tolerance)
    throw new JWTClaimValidationFailed('"nbf" claim timestamp check failed', claimsSet, "nbf", checkFailed);
  const exp = validateNumericDate(claimsSet, "exp");
  if (exp !== void 0 && exp <= now - tolerance)
    throw new JWTExpired('"exp" claim timestamp check failed', claimsSet, "exp", checkFailed);
  if (maxTokenAge !== void 0) {
    const age = now - iat, max = validateInput("maxTokenAge option", typeof maxTokenAge == "number" ? maxTokenAge : secs(maxTokenAge));
    if (max < 0)
      throw new TypeError("Invalid maxTokenAge option input");
    if (age - tolerance > max)
      throw new JWTExpired('"iat" claim timestamp check failed (too far in the past)', claimsSet, "iat", checkFailed);
    if (age < -tolerance)
      throw new JWTClaimValidationFailed('"iat" claim timestamp check failed (it should be in the past)', claimsSet, "iat", checkFailed);
  }
  return claimsSet;
}

// node_modules/jose/dist/webapi/jwt/verify.js
async function jwtVerify(jwt, key, options) {
  const [verified, b64] = await verifyCompact(jwt, prepareVerify(options), key);
  if (!b64)
    throw new JWTInvalid("JWTs MUST NOT use unencoded payload");
  const payload = validateClaimsSet(verified.protectedHeader, verified.payload, options);
  return { ...verified, payload };
}

// node_modules/jose/dist/webapi/jwks/local.js
function isUsableJWK(jwk, entry, alg, kid) {
  const { kty, key_ops: keyOps, ext, kid: jwkKid, alg: jwkAlg, use, crv } = jwk;
  return (ext === void 0 || typeof ext == "boolean") && (keyOps === void 0 || Array.isArray(keyOps) && keyOps.every((operation, index) => typeof operation == "string" && keyOps.indexOf(operation) === index) && keyOps.includes("verify")) && entry.kty.includes(kty) && (kid === void 0 || typeof kid == "string" && kid === jwkKid) && (jwkAlg === void 0 ? kty !== "AKP" : alg === jwkAlg) && (use === void 0 || use === "sig") && (!entry.crv || crv === entry.crv);
}
async function importWithAlgCache(cache2, jwk, entry) {
  const cached = cache2.get(jwk) || cache2.set(jwk, {}).get(jwk), { alg } = entry;
  if (cached[alg] === void 0) {
    const pending = jwkToKey(entry, jwk, true).then((key) => {
      if (key.type !== "public")
        throw new JWKSInvalid("JSON Web Key Set members must be public keys");
      return cached[alg] = key, key;
    }).catch((error) => {
      throw cached[alg] === pending && delete cached[alg], error;
    });
    cached[alg] = pending;
  }
  return cached[alg];
}
function createLocalJWKSet(jwks) {
  let snapshot;
  try {
    snapshot = structuredClone(jwks);
  } catch (cause) {
    throw new JWKSInvalid("JSON Web Key Set malformed", { cause });
  }
  if (!isJwkSet(snapshot))
    throw new JWKSInvalid("JSON Web Key Set malformed");
  const metadata = snapshot.keys.map((jwk) => {
    const normalized = snapshotJwk(jwk);
    return Array.isArray(normalized.key_ops) && (normalized.key_ops = [...normalized.key_ops]), normalized;
  }), cached = /* @__PURE__ */ new WeakMap();
  return Object.defineProperty(async (protectedHeader, token) => {
    const { alg, kid } = { ...protectedHeader, ...token?.header }, entry = typeof alg == "string" ? JWS[alg] : void 0;
    if (!entry || entry.secret)
      throw new JOSENotSupported('Unsupported "alg" value for a JSON Web Key Set');
    const candidates = snapshot.keys.filter((_, index) => isUsableJWK(metadata[index], entry, alg, kid)), { 0: jwk, length } = candidates;
    if (!length)
      throw new JWKSNoMatchingKey();
    if (length !== 1) {
      const error = new JWKSMultipleMatchingKeys();
      throw error[Symbol.asyncIterator] = async function* () {
        for (const jwk2 of candidates)
          try {
            yield await importWithAlgCache(cached, jwk2, entry);
          } catch {
          }
      }, error;
    }
    return importWithAlgCache(cached, jwk, entry);
  }, "jwks", {
    value: () => structuredClone(snapshot)
  });
}

// src/sessao.mjs
var segredo = () => base64url_exports.encode(crypto.getRandomValues(new Uint8Array(32)));
function exigir2(ok) {
  if (!ok) throw Error("Direito ou sess\xE3o n\xE3o confirmado. Tente novamente.");
}
var id = /^[a-z][a-z0-9-]{0,63}$/;
var resumo = async (...dados) => base64url_exports.encode(new Uint8Array(
  await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(dados)))
));
var operacaoValida = (v) => typeof v === "string" && v.length > 0 && v.length <= 256;
var semConfirmacao = (token) => !("guinalz_confirmacao" in token || "guinalz_confirmacao_ate" in token);
async function lerJson(r, limite, sinal) {
  const leitor = r.body?.getReader();
  try {
    const tamanho = r.headers.get("content-length");
    exigir2(leitor && r.status === 200 && !r.redirected && r.headers.get("cache-control")?.split(",").some((d) => d.trim().toLowerCase() === "no-store") && /^application\/json(?:\s*;|$)/i.test(r.headers.get("content-type")) && (tamanho === null || /^\d+$/.test(tamanho) && Number(tamanho) <= limite));
    const decoder2 = new TextDecoder("utf-8", { fatal: true });
    let texto = "";
    for (; ; ) {
      sinal.throwIfAborted();
      const { done, value } = await leitor.read();
      sinal.throwIfAborted();
      if (done) return JSON.parse(texto + decoder2.decode());
      limite -= value.byteLength;
      exigir2(limite >= 0);
      texto += decoder2.decode(value, { stream: true });
    }
  } catch (erro) {
    void leitor?.cancel().catch(() => {
    });
    throw erro;
  } finally {
    leitor?.releaseLock();
  }
}
function iniciarSessao(config, armazenamento, integrar) {
  semPrazoLocal(config);
  config = structuredClone(config);
  if (armazenamento === void 0) {
    try {
      armazenamento = globalThis.sessionStorage;
    } catch {
      armazenamento = null;
    }
  }
  const habilitada = config.indicacoes === true;
  const escopo = habilitada ? "openid direitos indicacoes" : "openid direitos";
  const { modalidades, franquia: habilitarFranquia } = capacidades(config);
  const {
    cliente,
    produto,
    emissor,
    api,
    portal,
    retorno,
    recursos,
    ambiente,
    chaves
  } = config;
  if (!integrar) exigir2(ambiente === "producao" && !habilitarFranquia && !habilitada);
  const url = new URL(retorno);
  exigir2(
    (ambiente === "teste" || perfilOperacional(config)) && [cliente, produto].every((x) => typeof x === "string" && id.test(x)) && url.href === retorno && !url.search && !url.hash && !url.username && !url.password
  );
  const origens = [emissor, api, portal, url.origin];
  exigir2(
    new Set(origens).size === (ambiente === "producao" ? 2 : 4) && origens.every((u) => new URL(u).origin === u && u.startsWith("https://"))
  );
  exigir2(!globalThis.location || location.origin === url.origin);
  exigir2(
    recursos && typeof recursos === "object" && !Array.isArray(recursos) && Object.entries(recursos).every(
      ([a, r]) => id.test(a) && typeof r === "string" && id.test(r)
    )
  );
  exigir2(
    chaves.keys.length && chaves.keys.every((k) => k.kty === "RSA" && !k.d && !k.p && !k.q)
  );
  const resolver = createLocalJWKSet(chaves), chave = JSON.stringify([emissor, cliente, produto, ambiente, retorno]);
  let sessaoId;
  let versao = 0, token, perfil, controle = new AbortController();
  const ouvintes = /* @__PURE__ */ new Set();
  let timer, canal;
  function limparObservacao() {
    clearTimeout(timer);
    canal?.close();
    canal = void 0;
  }
  function atual() {
    return perfil && perfil.fim > Date.now() ? perfil : null;
  }
  function avisar() {
    for (const fn of ouvintes)
      try {
        fn(atual());
      } catch {
      }
  }
  const complemento = integrar?.({
    habilitada,
    recursos,
    ambiente,
    chave,
    url,
    habilitarFranquia,
    atual
  });
  function trocar() {
    limparObservacao();
    versao++;
    controle.abort();
    controle = new AbortController();
    sessaoId = token = perfil = void 0;
    complemento?.trocar({
      baseUrl: api,
      produto,
      obterToken: async () => atual() ? token : null
    });
    avisar();
  }
  trocar();
  async function preparar(confirmacao) {
    if (!confirmacao) trocar();
    const v = versao, state = segredo(), nonce = confirmacao?.nonce ?? segredo(), verificador = segredo();
    const challenge = base64url_exports.encode(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(verificador)
        )
      )
    );
    exigir2(v === versao);
    exigir2(armazenamento);
    armazenamento.setItem(
      chave,
      JSON.stringify({
        state,
        nonce,
        verificador,
        convite: complemento?.convite,
        confirmacao,
        fim: Date.now() + 3e5
      })
    );
    const q = new URLSearchParams({
      response_type: "code",
      scope: escopo,
      client_id: cliente,
      redirect_uri: retorno,
      code_challenge_method: "S256",
      code_challenge: challenge,
      state,
      nonce
    });
    if (confirmacao) q.set("guinalz_confirmacao", confirmacao.modo);
    return emissor + "/authorize?" + q;
  }
  async function entrar(opcoes = {}) {
    semPrazoLocal(opcoes);
    exigir2(!("guinalz_confirmacao" in opcoes || "nova" in opcoes));
    return preparar();
  }
  async function solicitarConfirmacao(operacao, opcoes = {}) {
    const p = atual(), v = versao;
    exigir2(ambiente === "producao" && p && sessaoId && operacaoValida(operacao));
    exigir2(opcoes && typeof opcoes === "object" && !Array.isArray(opcoes));
    semPrazoLocal(opcoes);
    exigir2(Reflect.ownKeys(opcoes).every((k) => k === "nova"));
    const { nova = false } = opcoes;
    exigir2(typeof nova === "boolean");
    const modo = nova ? "nova" : "1";
    const inicio = Math.floor(Date.now() / 1e3);
    const sal = segredo();
    const par = await resumo(sal, p.sujeito, sessaoId);
    const nonce = await resumo(sal, cliente, par, operacao, modo, inicio);
    exigir2(v === versao && p === atual());
    return preparar({ nonce, modo, inicio, sal, par });
  }
  async function confirmarAcao(operacao, opcoes) {
    const destino = await solicitarConfirmacao(operacao, opcoes);
    globalThis.location.assign(destino);
  }
  async function consumir(href, operacao) {
    const u = new URL(href), q = u.searchParams;
    exigir2(
      !u.hash && !u.username && !u.password && u.origin + u.pathname === retorno
    );
    if (globalThis.location?.href === href)
      history.replaceState(null, "", retorno);
    exigir2(armazenamento);
    const t = JSON.parse(armazenamento.getItem(chave));
    armazenamento.removeItem(chave);
    exigir2(
      t && Number.isSafeInteger(t.fim) && t.fim > Date.now() && q.size === 3 && [t.state, t.nonce, t.verificador].every((x) => typeof x === "string" && /^[A-Za-z0-9_-]{43}$/.test(x)) && ["iss", "state", "code"].every((k) => q.getAll(k).length === 1) && !q.has("error") && q.get("iss") === emissor && q.get("state") === t.state && q.get("code")
    );
    const versaoInicial = versao;
    const confirmacao = t.confirmacao;
    exigir2(Boolean(confirmacao) === (operacao !== void 0));
    if (confirmacao) {
      const { sal, par, modo, inicio } = confirmacao;
      semPrazoLocal(confirmacao);
      exigir2(operacaoValida(operacao) && (modo === "1" || modo === "nova") && Number.isSafeInteger(inicio) && inicio > 0 && await resumo(sal, cliente, par, operacao, modo, inicio) === t.nonce);
    }
    exigir2(versaoInicial === versao);
    trocar();
    const v = versao;
    const sinal = AbortSignal.any([controle.signal, AbortSignal.timeout(1e4)]);
    const r = await fetch(emissor + "/token", {
      method: "POST",
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: sinal,
      body: new URLSearchParams({
        code: q.get("code"),
        grant_type: "authorization_code",
        client_id: cliente,
        redirect_uri: retorno,
        code_verifier: t.verificador
      })
    });
    const dados = await lerJson(r, 65536, sinal);
    exigir2(dados.token_type === "Bearer" && dados.scope === escopo);
    const verificar = (jwt, typ, audience) => jwtVerify(jwt, resolver, {
      typ,
      issuer: emissor,
      audience,
      algorithms: ["RS256"],
      maxTokenAge: 300,
      requiredClaims: ["iat", "exp", "sid", "sub", "jti"]
    });
    const [{ payload: b }, { payload: a }] = await Promise.all([
      verificar(dados.id_token, "JWT", cliente),
      verificar(dados.access_token, "at+jwt", api)
    ]);
    exigir2(
      b.nonce === t.nonce && b.aud === cliente && (b.azp === void 0 || b.azp === cliente) && (b.client_id === void 0 || b.client_id === cliente) && a.aud === api && a.client_id === cliente && a.produto === produto && a.ambiente === ambiente && a.perfil === "aplicativo" && a.scope === escopo && semConfirmacao(a) && [a, b].every(
        (x) => !("guinalz_max_age" in x || "max_age" in x || "maxAge" in x) && Number.isSafeInteger(x.iat) && Number.isSafeInteger(x.exp) && x.exp > x.iat && x.exp - x.iat <= 300
      ) && typeof a.sub === "string" && a.sub && a.sub === b.sub && typeof a.sid === "string" && a.sid && a.sid === b.sid && v === versao
    );
    let prova;
    if (confirmacao) {
      const { auth_time: autenticacao, guinalz_confirmacao_ate: ate } = b;
      exigir2(b.guinalz_confirmacao === confirmacao.modo && Number.isSafeInteger(autenticacao) && autenticacao > 0 && autenticacao <= b.iat && autenticacao <= a.iat && (a.auth_time === void 0 || a.auth_time === autenticacao) && (confirmacao.modo !== "nova" || autenticacao >= confirmacao.inicio) && Number.isSafeInteger(ate) && Number.isSafeInteger(ate * 1e3) && ate > autenticacao && await resumo(confirmacao.sal, b.sub, b.sid) === confirmacao.par && v === versao);
      const validoAte = Math.min(b.exp, a.exp, ate) * 1e3;
      exigir2(validoAte > Date.now());
      prova = Object.freeze({
        confirmada: true,
        operacao,
        autenticadoEm: autenticacao * 1e3,
        validoAte
      });
    } else exigir2(semConfirmacao(b));
    sessaoId = b.sid;
    token = dados.access_token;
    perfil = Object.freeze({
      sujeito: b.sub,
      fim: Math.min(a.exp, b.exp) * 1e3
    });
    const restante = perfil.fim - Date.now();
    if (restante <= 0) {
      trocar();
      exigir2(false);
    }
    timer = setTimeout(trocar, restante);
    timer.unref?.();
    if (typeof BroadcastChannel === "function") {
      try {
        const nome = base64url_exports.encode(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(chave + a.sid)
            )
          )
        );
        if (v === versao) {
          canal = new BroadcastChannel("guinalzid:" + nome);
          canal.unref?.();
          canal.onmessage = ({ data }) => {
            if (data === "revogar" && v === versao) trocar();
          };
        }
      } catch {
      }
    }
    exigir2(v === versao && atual());
    complemento?.restaurar(t.convite);
    avisar();
    exigir2(v === versao && atual() && (!prova || prova.validoAte > Date.now()));
    return prova ?? atual();
  }
  const concluir = (href) => consumir(href);
  async function concluirConfirmacao(href, operacao) {
    exigir2(typeof operacao === "string" && operacao.length > 0);
    return consumir(href, operacao);
  }
  async function sair({ revogar = false } = {}) {
    complemento?.limparConvite();
    const anterior = token;
    if (revogar && anterior) {
      try {
        canal?.postMessage("revogar");
      } catch {
      }
    }
    trocar();
    try {
      armazenamento.removeItem(chave);
    } catch {
    }
    if (revogar && anterior) {
      const r = await fetch(emissor + "/revoke", {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(1e4),
        body: new URLSearchParams({ token: anterior, client_id: cliente })
      });
      exigir2(r.ok);
    }
  }
  async function lerComSessao(caminho, sinal, headers) {
    const inicio = atual();
    exigir2(inicio && ambiente === "producao");
    const sinais = [controle.signal, AbortSignal.timeout(15e3)];
    if (sinal !== void 0) sinais.push(sinal);
    const signal = AbortSignal.any(sinais);
    signal.throwIfAborted();
    const destino = emissor + caminho;
    const resposta = await fetch(destino, {
      method: "GET",
      headers: { ...headers, Authorization: "Bearer " + token },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal
    });
    if (signal.aborted || inicio !== atual() || resposta.redirected || resposta.url !== destino) {
      void resposta.body?.cancel().catch(() => {
      });
      signal.throwIfAborted();
      exigir2(false);
    }
    return { resposta, signal };
  }
  async function requisitarDireitos(opcoes) {
    exigir2(opcoes && typeof opcoes === "object" && !Array.isArray(opcoes) && Reflect.ownKeys(opcoes).every((k) => k === "requisicao" || k === "sinal" || k === "versao"));
    exigir2(!("versao" in opcoes) || Object.hasOwn(opcoes, "versao"));
    const versaoApi = Object.hasOwn(opcoes, "versao") ? opcoes.versao : 1;
    exigir2(versaoApi === 1 || versaoApi === 2);
    const { requisicao, sinal } = opcoes;
    exigir2(typeof requisicao === "string" && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(requisicao));
    const caminho = (versaoApi === 2 ? "/v2/produtos/" : "/v1/produtos/") + produto + "/direitos";
    const { resposta, signal } = await lerComSessao(caminho, sinal, {
      Accept: "application/json",
      "X-Request-Id": requisicao,
      "X-Contexto": "aplicativo"
    });
    signal.throwIfAborted();
    exigir2(atual());
    return resposta;
  }
  return Object.freeze({
    ...complemento ? complemento.api : { requisitarDireitos },
    sairDoSSO: async () => {
      await sair();
      return emissor + "/logout";
    },
    async apagarDadosLocais(remover) {
      const p = atual();
      exigir2(p && typeof remover === "function");
      const escopo2 = JSON.stringify([chave, p.sujeito]);
      await sair();
      await remover(escopo2);
    },
    escopoLocal() {
      const p = atual();
      exigir2(p);
      return JSON.stringify([chave, p.sujeito]);
    },
    entrar,
    concluir,
    solicitarConfirmacao,
    confirmarAcao,
    concluirConfirmacao,
    sair,
    perfil: atual,
    async consultarPerfil({ sinal } = {}) {
      const inicio = atual();
      if (!inicio || ambiente !== "producao") return null;
      try {
        const { resposta, signal } = await lerComSessao("/userinfo", sinal);
        const { sub, guinalz_perfil: p } = await lerJson(resposta, 144 * 1024, signal);
        if (signal.aborted || inicio !== atual() || sub !== inicio.sujeito || !p)
          return null;
        const origens2 = {};
        for (const [campo, max] of [
          ["nome", 100],
          ["bio", 500],
          ["foto", 131100]
        ]) {
          if (typeof p[campo] !== "string" || Array.from(p[campo]).length > max)
            return null;
          if (p[campo]) {
            const origem = p.origens?.[campo];
            if (!["google", "microsoft", "yahoo", "facebook", "github", "gravatar"].includes(origem))
              return null;
            origens2[campo] = origem;
          }
        }
        if (p.foto && !/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(
          p.foto
        ))
          return null;
        return Object.freeze({
          nome: p.nome,
          bio: p.bio,
          foto: p.foto,
          origens: Object.freeze(origens2)
        });
      } catch {
        return null;
      }
    },
    observar(fn) {
      ouvintes.add(fn);
      fn(atual());
      return () => ouvintes.delete(fn);
    },
    abrirPortal(modo = "assinatura") {
      exigir2(
        modalidades.includes(modo) && (modo === "assinatura" || modo === "apoio")
      );
      if (ambiente === "producao")
        return portal + "/assinaturas?" + new URLSearchParams({ produto });
      return portal + "/portal/?" + new URLSearchParams({ produto, modo });
    }
  });
}

// src/identidade.mjs
function iniciar(config, armazenamento) {
  return iniciarSessao(config, armazenamento);
}
export {
  iniciar
};
