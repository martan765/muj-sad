import { TestBed } from '@angular/core/testing';
import { linkWithCredential, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { vi } from 'vitest';

import { FirebaseAuthService } from './firebase-auth.service';

// místo skutečného Firebase si držíme „přihlášeného“ uživatele v obyčejném objektu
const fake = vi.hoisted(() => {
  type FakeUser = { uid: string; email: string | null; isAnonymous: boolean };
  const auth = {
    currentUser: null as FakeUser | null,
    languageCode: null as string | null,
    authStateReady: () => Promise.resolve(),
  };
  const prihlasit = (user: FakeUser) => {
    auth.currentUser = user;
    return Promise.resolve({ user });
  };
  return { auth, prihlasit };
});

vi.mock('firebase/auth', () => ({
  initializeAuth: () => fake.auth,
  indexedDBLocalPersistence: {},
  browserLocalPersistence: {},
  EmailAuthProvider: { credential: (email: string, heslo: string) => ({ email, heslo }) },
  signInAnonymously: vi.fn(() => fake.prihlasit({ uid: `anon-${Math.random()}`, email: null, isAnonymous: true })),
  signInWithEmailAndPassword: vi.fn((_auth: unknown, email: string) =>
    fake.prihlasit({ uid: 'uid-z-uctu', email, isAnonymous: false }),
  ),
  linkWithCredential: vi.fn((user: { uid: string }, cred: { email: string }) =>
    fake.prihlasit({ uid: user.uid, email: cred.email, isAnonymous: false }),
  ),
  signOut: vi.fn(() => {
    fake.auth.currentUser = null;
    return Promise.resolve();
  }),
  sendPasswordResetEmail: vi.fn(() => Promise.resolve()),
}));

describe('FirebaseAuthService', () => {
  let service: FirebaseAuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    fake.auth.currentUser = null;
    TestBed.resetTestingModule();
    service = TestBed.inject(FirebaseAuthService);
  });

  it('bez uložené relace vytvoří anonymního uživatele, jen jednou i při více voláních', async () => {
    const [prvni, druhy] = await Promise.all([service.initialize(), service.initialize()]);

    expect(prvni).toBe(druhy);
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    expect(service.jeAnonymni()).toBe(true);
  });

  it('uloženou relaci použije znovu', async () => {
    fake.auth.currentUser = { uid: 'ulozeny', email: 'a@b.cz', isAnonymous: false };

    expect(await service.initialize()).toBe('ulozeny');
    expect(signInAnonymously).not.toHaveBeenCalled();
    expect(service.uzivatel()).toEqual({ uid: 'ulozeny', email: 'a@b.cz', anonymni: false });
  });

  it('registrace propojí anonymní účet s e-mailem a UID zůstane', async () => {
    const uid = await service.initialize();

    await service.registrovat('martin@example.com', 'tajneheslo');

    expect(linkWithCredential).toHaveBeenCalled();
    expect(service.userId()).toBe(uid);
    expect(service.uzivatel()).toMatchObject({ email: 'martin@example.com', anonymni: false });
  });

  it('přihlášení do existujícího účtu změní UID', async () => {
    await service.initialize();

    await service.prihlasit('martin@example.com', 'tajneheslo');

    expect(signInWithEmailAndPassword).toHaveBeenCalled();
    expect(await service.uid()).toBe('uid-z-uctu');
    expect(service.jeAnonymni()).toBe(false);
  });

  it('po odhlášení je zase anonymní uživatel s novým UID', async () => {
    fake.auth.currentUser = { uid: 'uid-z-uctu', email: 'a@b.cz', isAnonymous: false };
    await service.initialize();

    await service.odhlasit();

    expect(signOut).toHaveBeenCalled();
    expect(service.jeAnonymni()).toBe(true);
    expect(await service.uid()).not.toBe('uid-z-uctu');
  });
});
