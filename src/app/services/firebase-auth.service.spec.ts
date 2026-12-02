import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import type { FirebaseAuthApi } from './firebase-auth.service';
import { FIREBASE_AUTH_API, FirebaseAuthService } from './firebase-auth.service';

type FakeUser = { uid: string; email: string | null; isAnonymous: boolean };

// místo skutečného Firebase si držíme „přihlášeného“ uživatele v obyčejném objektu
const auth = {
  currentUser: null as FakeUser | null,
  authStateReady: () => Promise.resolve(),
};

function prihlasit(user: FakeUser) {
  auth.currentUser = user;
  return Promise.resolve({ user });
}

const api = {
  auth,
  credential: (email: string, heslo: string) => ({ email, heslo }),
  signInAnonymously: vi.fn(() => prihlasit({ uid: `anon-${Math.random()}`, email: null, isAnonymous: true })),
  signInWithEmailAndPassword: vi.fn((_auth: unknown, email: string) =>
    prihlasit({ uid: 'uid-z-uctu', email, isAnonymous: false }),
  ),
  linkWithCredential: vi.fn((user: FakeUser, cred: { email: string }) =>
    prihlasit({ uid: user.uid, email: cred.email, isAnonymous: false }),
  ),
  signOut: vi.fn(() => {
    auth.currentUser = null;
    return Promise.resolve();
  }),
  sendPasswordResetEmail: vi.fn(() => Promise.resolve()),
};

describe('FirebaseAuthService', () => {
  let service: FirebaseAuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    auth.currentUser = null;
    TestBed.configureTestingModule({
      providers: [{ provide: FIREBASE_AUTH_API, useValue: api as unknown as FirebaseAuthApi }],
    });
    service = TestBed.inject(FirebaseAuthService);
  });

  it('bez uložené relace vytvoří anonymního uživatele, jen jednou i při více voláních', async () => {
    const [prvni, druhy] = await Promise.all([service.initialize(), service.initialize()]);

    expect(prvni).toBe(druhy);
    expect(api.signInAnonymously).toHaveBeenCalledTimes(1);
    expect(service.jeAnonymni()).toBe(true);
  });

  it('uloženou relaci použije znovu', async () => {
    auth.currentUser = { uid: 'ulozeny', email: 'a@b.cz', isAnonymous: false };

    expect(await service.initialize()).toBe('ulozeny');
    expect(api.signInAnonymously).not.toHaveBeenCalled();
    expect(service.uzivatel()).toEqual({ uid: 'ulozeny', email: 'a@b.cz', anonymni: false });
  });

  it('registrace propojí anonymní účet s e-mailem a UID zůstane', async () => {
    const uid = await service.initialize();

    await service.registrovat('martin@example.com', 'tajneheslo');

    expect(api.linkWithCredential).toHaveBeenCalled();
    expect(service.userId()).toBe(uid);
    expect(service.uzivatel()).toMatchObject({ email: 'martin@example.com', anonymni: false });
  });

  it('přihlášení do existujícího účtu změní UID', async () => {
    await service.initialize();

    await service.prihlasit('martin@example.com', 'tajneheslo');

    expect(api.signInWithEmailAndPassword).toHaveBeenCalled();
    expect(await service.uid()).toBe('uid-z-uctu');
    expect(service.jeAnonymni()).toBe(false);
  });

  it('po odhlášení je zase anonymní uživatel s novým UID', async () => {
    auth.currentUser = { uid: 'uid-z-uctu', email: 'a@b.cz', isAnonymous: false };
    await service.initialize();

    await service.odhlasit();

    expect(api.signOut).toHaveBeenCalled();
    expect(service.jeAnonymni()).toBe(true);
    expect(await service.uid()).not.toBe('uid-z-uctu');
  });
});
