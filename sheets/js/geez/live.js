// Live reads over the Firebase SDK's one socket. Never use EventSource on the database: each one holds one of the
// browser's six connections to it (all tabs together), and once they are full every save times out.
// Not through rodeo-firebase.js: that may be the Gaia character view (?db=gaia), which does not carry these paths.
import { login } from '../../../js/login.js';
const CDN = 'https://www.gstatic.com/firebasejs/11.1.0';
let sdk;
export async function live(path, onData, onError) {
  sdk ||= Promise.all([login(), import(`${CDN}/firebase-database.js`)])
    .then(([app, database]) => ({ ...database, db: database.getDatabase(app) }));
  const { db, ref, onValue } = await sdk;
  return onValue(ref(db, path), (snapshot) => onData(snapshot.val()), onError);
}
