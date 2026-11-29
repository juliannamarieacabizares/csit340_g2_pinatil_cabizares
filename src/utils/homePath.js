// Where each role lands after signing in (or when the wanted page is not allowed).
export function homePathFor(user) {
  return user?.role === 'ADMIN' ? '/admin/bookings' : '/schedule';
}
