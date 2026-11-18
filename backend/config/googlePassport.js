const crypto = require("crypto");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const { verifyGoogleProfile } = require("../controllers/authController");

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
const callbackURL = process.env.GOOGLE_CALLBACK_URL;
const googleOAuthConfigured = Boolean(clientId && clientSecret && callbackURL);
const googleClientUrl = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")[0]
  .trim()
  .replace(/\/+$/, "");
const stateCookieName = "campus-google-oauth-state";
const stateCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: callbackURL?.startsWith("https://") || false,
  path: "/",
  maxAge: 5 * 60 * 1000,
};

function readStateCookie(req) {
  const cookieHeader = req.get("cookie") || "";
  const stateCookie = cookieHeader.split(";").map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${stateCookieName}=`));
  return stateCookie ? stateCookie.slice(stateCookieName.length + 1) : "";
}

const stateStore = {
  store(req, meta, done) {
    const state = crypto.randomBytes(32).toString("hex");
    req.res.cookie(stateCookieName, state, stateCookieOptions);
    done(null, state);
  },
  verify(req, providedState, meta, done) {
    const storedState = readStateCookie(req);
    req.res.clearCookie(stateCookieName, stateCookieOptions);
    const isValidState = /^[a-f0-9]{64}$/.test(providedState || "")
      && /^[a-f0-9]{64}$/.test(storedState)
      && crypto.timingSafeEqual(Buffer.from(providedState, "hex"), Buffer.from(storedState, "hex"));
    done(null, isValidState, isValidState ? undefined : "Google sign-in state is invalid or expired.");
  },
};

if (googleOAuthConfigured) {
  passport.use(new GoogleStrategy(
    {
      clientID: clientId,
      clientSecret,
      callbackURL,
      scope: ["profile", "email"],
      state: true,
      store: stateStore,
    },
    (accessToken, refreshToken, profile, done) => {
      verifyGoogleProfile(profile).then(
        (user) => done(null, user || false),
        (error) => done(error),
      );
    },
  ));
}

module.exports = { googleOAuthConfigured, googleClientUrl };
