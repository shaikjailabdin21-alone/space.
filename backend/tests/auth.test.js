import assert from "node:assert/strict";
import { mock, test } from "node:test";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.CORS_ORIGINS = "http://localhost:5173, http://127.0.0.1:5173, http://10.168.60.15:5173, https://fullnesslabs.online";
process.env.JWT_ACCESS_SECRET = "test-access-secret-not-used-outside-tests-0001";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-not-used-outside-tests-0002";
process.env.OTP_HASH_SECRET = "test-otp-hmac-secret-not-used-outside-tests-0003";
process.env.BCRYPT_SALT_ROUNDS = "10";
process.env.LOGIN_RATE_LIMIT_MAX = "100";
process.env.OTP_RATE_LIMIT_MAX = "100";

const [{ app }, { authService }, { User }, { OtpChallenge }, { env }, tokens, { otpService }, { emailService }, jwt, bcrypt] = await Promise.all([
  import("../src/app.js"),
  import("../src/services/auth.service.js"),
  import("../src/models/User.model.js"),
  import("../src/models/OtpChallenge.model.js"),
  import("../src/config/environment.js"),
  import("../src/utils/token.utils.js"),
  import("../src/services/otp.service.js"),
  import("../src/services/email.service.js"),
  import("jsonwebtoken"),
  import("bcrypt"),
]);

const testUser = { id: "user-123", _id: "user-123", name: "Ari Example", email: "ari@example.test", role: "USER", avatar: "", emailVerified: true, isActive: true };

test("CORS allows approved origins on authentication preflights with credentials", async () => {
  for (const origin of ["http://localhost:5173", "http://127.0.0.1:5173", "http://10.168.60.15:5173", "https://fullnesslabs.online"]) {
    for (const path of ["/api/auth/login", "/api/auth/refresh", "/api/auth/logout"]) {
      const response = await request(app).options(path)
        .set("Origin", origin)
        .set("Access-Control-Request-Method", "POST")
        .set("Access-Control-Request-Headers", "content-type,authorization");
      assert.equal(response.status, 204, `${path} preflight for ${origin}`);
      assert.equal(response.headers["access-control-allow-origin"], origin);
      assert.equal(response.headers["access-control-allow-credentials"], "true");
      assert.match(response.headers["access-control-allow-methods"], /OPTIONS/);
      assert.match(response.headers["access-control-allow-headers"], /Authorization/i);
    }
  }
});

test("requests without an Origin header are allowed for non-browser clients", async () => {
  const response = await request(app).get("/api/health");
  assert.equal(response.status, 200);
  assert.equal(response.headers["access-control-allow-origin"], undefined);
});

test("CORS rejects an unconfigured origin without wildcard credentials", async () => {
  const response = await request(app).options("/api/portfolios")
    .set("Origin", "http://untrusted.example")
    .set("Access-Control-Request-Method", "POST");
  assert.equal(response.status, 403);
  assert.equal(response.headers["access-control-allow-origin"], undefined);
  const subdomain = await request(app).options("/api/auth/login")
    .set("Origin", "https://anything.fullnesslabs.online")
    .set("Access-Control-Request-Method", "POST");
  assert.equal(subdomain.status, 403);
  assert.equal(subdomain.headers["access-control-allow-origin"], undefined);
});

test("login creates a cookie session after password authentication", async (context) => {
  context.mock.method(authService, "login", async (input) => {
    assert.equal(input.email, "ari@example.test");
    return { accessToken: "access.jwt.value", refreshToken: "refresh.jwt.value", user: testUser };
  });
  const response = await request(app).post("/api/auth/login").set("Origin", "http://localhost:5173").send({ email: "ARI@example.test", password: "correct horse" });
  assert.equal(response.status, 200);
  assert.equal(response.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.equal(response.headers["access-control-allow-credentials"], "true");
  assert.equal(response.body.data.user.email, testUser.email);
  assert.equal(response.headers["set-cookie"].length, 2);
  assert.match(response.headers["set-cookie"][0], /HttpOnly/i);
  assert.match(response.headers["set-cookie"][0], /SameSite=Lax/i);
  assert.match(response.headers["set-cookie"][0], /Path=\/api(?:;|$)/i);
  assert.match(response.headers["set-cookie"][1], /Path=\/api\/auth(?:;|$)/i);
  assert.equal(JSON.stringify(response.body).includes("accessToken"), false);
});

test("login rejects invalid input before calling the authentication service", async (context) => {
  const login = context.mock.method(authService, "login", async () => assert.fail("service should not run"));
  const response = await request(app).post("/api/auth/login").send({ email: "not-an-email", password: "" });
  assert.equal(response.status, 400);
  assert.equal(login.mock.callCount(), 0);
  assert.equal(response.body.error.code, "VALIDATION_ERROR");
});

test("registration endpoint validates fields and delegates only valid requests", async (context) => {
  const register = context.mock.method(authService, "register", async (input) => {
    assert.equal(input.email, "ari@example.test");
    return { accessToken: "access.jwt.value", refreshToken: "refresh.jwt.value", user: testUser };
  });
  const invalid = await request(app).post("/api/auth/register").send({ name: "A", email: "bad", password: "short", confirmPassword: "no" });
  assert.equal(invalid.status, 400);
  assert.equal(register.mock.callCount(), 0);
  const valid = await request(app).post("/api/auth/register").send({ name: "Ari Example", email: "ARI@example.test", password: "a-long-test-password", confirmPassword: "a-long-test-password" });
  assert.equal(valid.status, 201);
  assert.equal(valid.body.data.user.email, testUser.email);
  assert.equal(valid.headers["set-cookie"].length, 2);
});

test("OTP endpoints are disabled while password-only authentication is active", async () => {
  for (const path of ["/verify-email-otp", "/resend-otp", "/verify-login-otp", "/forgot-password", "/verify-reset-otp", "/reset-password"]) {
    const response = await request(app).post(`/api/auth${path}`).send({});
    assert.equal(response.status, 404, `${path} should not be mounted`);
  }
});

test("refresh and logout endpoints rotate and clear cookie sessions", async (context) => {
  context.mock.method(authService, "refresh", async (token) => {
    assert.equal(token, "old-refresh-token");
    return { accessToken: "new.access", refreshToken: "new.refresh", user: testUser };
  });
  context.mock.method(authService, "logout", async (token) => {
    assert.equal(token, "old-refresh-token");
    return { loggedOut: true };
  });
  const refreshed = await request(app).post("/api/auth/refresh-token").set("Origin", "http://localhost:5173").set("Cookie", `${env.refreshCookieName}=old-refresh-token`);
  assert.equal(refreshed.status, 200);
  assert.equal(refreshed.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.equal(refreshed.headers["access-control-allow-credentials"], "true");
  assert.equal(refreshed.headers["set-cookie"].length, 2);
  const loggedOut = await request(app).post("/api/auth/logout").set("Origin", "http://localhost:5173").set("Cookie", `${env.refreshCookieName}=old-refresh-token`);
  assert.equal(loggedOut.status, 200);
  assert.equal(loggedOut.headers["access-control-allow-origin"], "http://localhost:5173");
  assert.equal(loggedOut.headers["access-control-allow-credentials"], "true");
  assert.equal(loggedOut.headers["set-cookie"].length, 2);
  assert.match(loggedOut.headers["set-cookie"][0], /Expires=Thu, 01 Jan 1970/i);
});

test("/me requires a valid access cookie and returns only public user fields", async (context) => {
  const token = jwt.default.sign({ type: "access", role: "ADMIN" }, env.jwtAccessSecret, { subject: testUser.id, expiresIn: "2m" });
  context.mock.method(User, "findById", async () => testUser);
  context.mock.method(authService, "currentUser", async () => testUser);
  const denied = await request(app).get("/api/auth/me");
  const accepted = await request(app).get("/api/auth/me").set("Cookie", `${env.accessCookieName}=${token}`);
  assert.equal(denied.status, 401);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.data.user.passwordHash, undefined);
  assert.equal(accepted.body.data.user.role, "USER");
});

test("OTP values are six random digits and their stored representation is keyed and challenge-bound", () => {
  const first = tokens.createOtp();
  const second = tokens.createOtp();
  const challengeId = tokens.createChallengeId();
  const digest = tokens.hashOtp(first, challengeId, "LOGIN");
  assert.match(first, /^\d{6}$/);
  assert.match(second, /^\d{6}$/);
  assert.notEqual(digest, first);
  assert.notEqual(digest, tokens.hashOtp(first, tokens.createChallengeId(), "LOGIN"));
  assert.notEqual(digest, tokens.hashOtp(first, challengeId, "PASSWORD_RESET"));
});

test("an incorrect OTP increments the attempt counter and returns a generic rejection", async (context) => {
  const challengeId = tokens.createChallengeId();
  const row = { _id: "otp-1", userId: "user-1", otpHash: tokens.hashOtp("345678", challengeId, "LOGIN"), expiresAt: new Date(Date.now() + 60_000), attempts: 0, maxAttempts: 5, consumedAt: null };
  context.mock.method(OtpChallenge, "findOne", () => ({ select: () => row }));
  const update = context.mock.method(OtpChallenge, "updateOne", async (_query, change) => { row.attempts += change.$inc.attempts; });
  await assert.rejects(otpService.verify({ challengeId, code: "000000", purpose: "LOGIN" }), { code: "OTP_INVALID", status: 400 });
  assert.equal(row.attempts, 1);
  assert.equal(update.mock.callCount(), 1);
});

test("an expired OTP is rejected without consumption", async (context) => {
  const challengeId = tokens.createChallengeId();
  const row = { _id: "otp-expired", userId: "user-1", otpHash: tokens.hashOtp("345678", challengeId, "LOGIN"), expiresAt: new Date(Date.now() - 1), attempts: 0, maxAttempts: 5, consumedAt: null };
  context.mock.method(OtpChallenge, "findOne", () => ({ select: () => row }));
  const consume = context.mock.method(OtpChallenge, "findOneAndUpdate", async () => assert.fail("expired OTP must not be consumed"));
  await assert.rejects(otpService.verify({ challengeId, code: "345678", purpose: "LOGIN" }), { code: "OTP_INVALID", status: 400 });
  assert.equal(consume.mock.callCount(), 0);
});

test("a valid OTP is consumed exactly once", async (context) => {
  const challengeId = tokens.createChallengeId();
  const row = { _id: "otp-valid", userId: "user-1", otpHash: tokens.hashOtp("345678", challengeId, "LOGIN"), expiresAt: new Date(Date.now() + 60_000), attempts: 0, maxAttempts: 5, consumedAt: null };
  context.mock.method(OtpChallenge, "findOne", () => ({ select: () => row }));
  const consume = context.mock.method(OtpChallenge, "findOneAndUpdate", async (_query, change) => ({ ...row, consumedAt: change.$set.consumedAt }));
  const result = await otpService.verify({ challengeId, code: "345678", purpose: "LOGIN" });
  assert.equal(result.userId, "user-1");
  assert.equal(consume.mock.callCount(), 1);
});

test("registration hashes passwords, forces USER role, and creates a session without OTP", async (context) => {
  const createdUsers = [];
  context.mock.method(User, "exists", async () => null);
  context.mock.method(User, "create", async (data) => { createdUsers.push(data); return { ...data, _id: "new-user" }; });
  context.mock.method(User, "findByIdAndUpdate", async () => undefined);
  const result = await authService.register({ name: "Ari Example", email: "ARI@example.test", password: "a-long-test-password" });
  assert.equal(createdUsers[0].email, "ari@example.test");
  assert.equal(createdUsers[0].role, "USER");
  assert.equal(await bcrypt.default.compare("a-long-test-password", createdUsers[0].passwordHash), true);
  assert.equal(createdUsers[0].emailVerified, true);
  assert.equal(result.user.email, "ari@example.test");
  assert.equal(typeof result.accessToken, "string");
});

test("duplicate registration is rejected before another account or OTP is created", async (context) => {
  context.mock.method(User, "exists", async () => ({ _id: "existing" }));
  const create = context.mock.method(User, "create", async () => assert.fail("duplicate account must not be created"));
  await assert.rejects(authService.register({ name: "Ari Example", email: "ari@example.test", password: "a-long-test-password" }), { code: "EMAIL_ALREADY_REGISTERED", status: 409 });
  assert.equal(create.mock.callCount(), 0);
});

test("login issues a session only after bcrypt password verification", async (context) => {
  const hash = await bcrypt.default.hash("a-long-test-password", 10);
  const user = { ...testUser, passwordHash: hash };
  context.mock.method(User, "findOne", () => ({ select: async () => user }));
  context.mock.method(User, "findByIdAndUpdate", async () => undefined);
  const result = await authService.login({ email: "ARI@example.test", password: "a-long-test-password" });
  assert.equal(typeof result.accessToken, "string");
  assert.equal(result.user.email, testUser.email);
});

test("incorrect password is rejected without issuing a session", async (context) => {
  const hash = await bcrypt.default.hash("a-long-test-password", 10);
  context.mock.method(User, "findOne", () => ({ select: async () => ({ ...testUser, passwordHash: hash, emailVerified: true }) }));
  await assert.rejects(authService.login({ email: "ari@example.test", password: "wrong-password" }), { code: "INVALID_CREDENTIALS", status: 401 });
});

test("refresh token rotation replaces the stored digest and rejects replay", async (context) => {
  const refreshToken = tokens.signRefreshToken(testUser);
  const user = { ...testUser, refreshTokenHash: tokens.hashRefreshToken(refreshToken) };
  context.mock.method(User, "findById", () => ({ select: async () => user }));
  let newHash;
  context.mock.method(User, "findOneAndUpdate", async (_filter, update) => { newHash = update.$set.refreshTokenHash; return user; });
  const rotated = await authService.refresh(refreshToken);
  assert.notEqual(rotated.refreshToken, refreshToken);
  assert.equal(newHash, tokens.hashRefreshToken(rotated.refreshToken));
  user.refreshTokenHash = newHash;
  await assert.rejects(authService.refresh(refreshToken), { code: "INVALID_REFRESH_TOKEN", status: 401 });
});

test("logout revokes the stored refresh digest and returns without exposing tokens", async (context) => {
  const refreshToken = tokens.signRefreshToken(testUser);
  const update = context.mock.method(User, "updateOne", async () => ({ modifiedCount: 1 }));
  const result = await authService.logout(refreshToken);
  assert.deepEqual(result, { loggedOut: true });
  assert.equal(update.mock.callCount(), 1);
  assert.equal(update.mock.calls[0].arguments[1].$set.refreshTokenHash, null);
});
