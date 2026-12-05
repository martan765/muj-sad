import { zpravaChyby } from './auth-chyby';

describe('zpravaChyby', () => {
  it('přeloží známý kód z Firebase', () => {
    expect(zpravaChyby({ code: 'auth/weak-password' })).toBe('Heslo je moc slabé, musí mít aspoň 6 znaků.');
    expect(zpravaChyby({ code: 'auth/invalid-credential' })).toBe('Špatný e-mail nebo heslo.');
  });

  it('na neznámou chybu vrátí obecnou zprávu', () => {
    expect(zpravaChyby({ code: 'auth/neco-noveho' })).toBe('Něco se pokazilo. Zkuste to prosím znovu.');
    expect(zpravaChyby(new Error('bum'))).toBe('Něco se pokazilo. Zkuste to prosím znovu.');
    expect(zpravaChyby(null)).toBe('Něco se pokazilo. Zkuste to prosím znovu.');
  });
});
