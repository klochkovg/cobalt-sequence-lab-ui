// Users and roles for the mock Cobalt API.
//
// Shaped like the relational tables a real server would keep:
//   roles: id INTEGER PK, name TEXT UNIQUE          — three fixed rows (admin, user, guest)
//   users: id INTEGER PK, name, email, description, role_id INTEGER FK → roles.id
// The mock has a single user: the one `GET /api/me` returns for every caller.

/** The predefined roles. Their ids are fixed, so they can serve as foreign keys. */
export const ROLES = Object.freeze([
  Object.freeze({ id: 1, name: 'admin' }),
  Object.freeze({ id: 2, name: 'user' }),
  Object.freeze({ id: 3, name: 'guest' }),
]);

/** The user the mock serves when nothing else is configured. */
export const DEFAULT_USER = Object.freeze({
  id: 1,
  name: 'lab user',
  email: 'lab.user@example.com',
  description: '',
  role_id: 2,
});

/** The role with this id, or undefined. */
export function roleById(id) {
  return ROLES.find((role) => role.id === id);
}

/** The role with this name, or undefined. */
export function roleByName(name) {
  return ROLES.find((role) => role.name === name);
}

/**
 * A user record: DEFAULT_USER with the given fields replaced. Undefined or empty fields keep their
 * default. Throws when `role_id` does not reference one of ROLES.
 */
export function makeUser(overrides = {}) {
  const user = { ...DEFAULT_USER };
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined && value !== '') user[key] = value;
  }
  if (!roleById(user.role_id)) {
    throw new Error(
      `unknown role_id ${user.role_id}: expected one of ${ROLES.map((r) => `${r.id} (${r.name})`).join(', ')}`,
    );
  }
  return user;
}

/** The user as `GET /api/me` returns it: the record joined with its role. */
export function userView(user) {
  return { ...user, role: { ...roleById(user.role_id) } };
}
