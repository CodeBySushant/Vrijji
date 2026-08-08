// User persistence, same two-implementation pattern as orderStore.
// Falls back to memory when DATABASE_URL is absent so auth still works
// in a no-database demo.

const bcrypt = require('bcryptjs');
const { prisma, hasDb } = require('../db');

const ROUNDS = 10;

/** Never let a hash or an internal field reach the client. */
function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    avatarUrl: u.avatarUrl,
    locale: u.locale,
    role: u.role,
    createdAt: u.createdAt,
  };
}

class PrismaUserStore {
  async findByEmail(email) {
    return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }
  async findByGoogleId(googleId) {
    return prisma.user.findUnique({ where: { googleId } });
  }
  async findById(id) {
    return prisma.user.findUnique({ where: { id } });
  }
  async createWithPassword({ email, password, name }) {
    return prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash: await bcrypt.hash(password, ROUNDS),
        name,
        lastLoginAt: new Date(),
      },
    });
  }
  async createWithGoogle({ email, googleId, name, avatarUrl }) {
    return prisma.user.create({
      data: {
        email: email ? email.toLowerCase() : null,
        googleId,
        name,
        avatarUrl,
        lastLoginAt: new Date(),
      },
    });
  }
  /** Someone signed up by email, then later used Google with the same address. */
  async linkGoogle(userId, { googleId, avatarUrl }) {
    return prisma.user.update({
      where: { id: userId },
      data: { googleId, avatarUrl, lastLoginAt: new Date() },
    });
  }
  async touchLogin(id) {
    return prisma.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
  }
  async setLocale(id, locale) {
    return prisma.user.update({ where: { id }, data: { locale } });
  }
}

class MemoryUserStore {
  #byId = new Map();

  #find(pred) {
    return [...this.#byId.values()].find(pred) || null;
  }
  async findByEmail(email) {
    const e = email.toLowerCase();
    return this.#find((u) => u.email === e);
  }
  async findByGoogleId(googleId) {
    return this.#find((u) => u.googleId === googleId);
  }
  async findById(id) {
    return this.#byId.get(id) || null;
  }
  #make(data) {
    const u = {
      id: 'u_' + Math.random().toString(36).slice(2, 12),
      email: null, passwordHash: null, googleId: null, phone: null,
      name: null, avatarUrl: null, locale: 'en', role: 'CUSTOMER',
      trustTier: 0, createdAt: new Date(), lastLoginAt: new Date(),
      ...data,
    };
    this.#byId.set(u.id, u);
    return u;
  }
  async createWithPassword({ email, password, name }) {
    return this.#make({
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, ROUNDS),
      name,
    });
  }
  async createWithGoogle({ email, googleId, name, avatarUrl }) {
    return this.#make({
      email: email ? email.toLowerCase() : null,
      googleId, name, avatarUrl,
    });
  }
  async linkGoogle(userId, { googleId, avatarUrl }) {
    const u = this.#byId.get(userId);
    if (u) Object.assign(u, { googleId, avatarUrl, lastLoginAt: new Date() });
    return u;
  }
  async touchLogin(id) {
    const u = this.#byId.get(id);
    if (u) u.lastLoginAt = new Date();
    return u;
  }
  async setLocale(id, locale) {
    const u = this.#byId.get(id);
    if (u) u.locale = locale;
    return u;
  }
}

const userStore = hasDb ? new PrismaUserStore() : new MemoryUserStore();

const verifyPassword = (plain, hash) =>
  hash ? bcrypt.compare(plain, hash) : Promise.resolve(false);

module.exports = { userStore, publicUser, verifyPassword };
