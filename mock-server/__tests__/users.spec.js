// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { DEFAULT_USER, ROLES, makeUser, roleById, roleByName, userView } from '../users.js';

describe('roles', () => {
  it('has exactly admin, user and guest with fixed ids', () => {
    expect(ROLES).toEqual([
      { id: 1, name: 'admin' },
      { id: 2, name: 'user' },
      { id: 3, name: 'guest' },
    ]);
  });

  it('looks roles up by id and by name', () => {
    expect(roleById(3)).toEqual({ id: 3, name: 'guest' });
    expect(roleByName('admin')).toEqual({ id: 1, name: 'admin' });
    expect(roleById(4)).toBeUndefined();
    expect(roleByName('root')).toBeUndefined();
  });

  it('cannot be modified', () => {
    expect(Object.isFrozen(ROLES)).toBe(true);
    expect(Object.isFrozen(ROLES[0])).toBe(true);
  });
});

describe('users', () => {
  it('fills missing and empty fields from the default user', () => {
    expect(makeUser({ name: 'Ada', email: '', description: undefined })).toEqual({
      ...DEFAULT_USER,
      name: 'Ada',
    });
  });

  it('rejects a role_id that references no role', () => {
    expect(() => makeUser({ role_id: 0 })).toThrow(/unknown role_id 0/);
  });

  it('joins the user with its role', () => {
    expect(userView(makeUser({ role_id: 3 }))).toEqual({
      ...DEFAULT_USER,
      role_id: 3,
      role: { id: 3, name: 'guest' },
    });
  });
});
