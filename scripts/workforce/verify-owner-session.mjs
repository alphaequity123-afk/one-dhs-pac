/** Read production variables from stdin; never print credentials or cookies. */
import assert from 'node:assert/strict';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const variables = JSON.parse(input); input = '';
const origin = 'https://web-production-50d04b26.up.railway.app';
assert.ok(variables.OWNER_PASSWORD, 'Owner sign-in is not configured.');
const anonymous = await fetch(`${origin}/manage`, { redirect: 'manual' });
assert.match(anonymous.headers.get('location') ?? '', /\/manage\/login$/);
const page = await fetch(`${origin}/manage/login`);
const html = await page.text();
function actionForm(html) {
  const name = html.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(name, 'Expected an owner server-action form.');
  const form = new FormData(); form.set(name, ''); return form;
}
const login = actionForm(html);
login.set('name', 'Integration verification');
login.set('password', variables.OWNER_PASSWORD);
delete variables.OWNER_PASSWORD;
const signedIn = await fetch(`${origin}/manage/login`, { method: 'POST', body: login, redirect: 'manual', headers: { Origin: origin } });
assert.equal(signedIn.status, 303, 'Owner sign-in failed.');
assert.equal(signedIn.headers.get('location'), '/manage');
const cookieHeader = signedIn.headers.getSetCookie().find(value => value.startsWith('pac_owner='));
assert.ok(cookieHeader?.includes('HttpOnly') && cookieHeader?.includes('Secure'), 'Owner cookie protections missing.');
const cookie = cookieHeader.split(';')[0];
const manage = await fetch(`${origin}/manage`, { headers: { Cookie: cookie }, redirect: 'manual' });
assert.equal(manage.status, 200);
const manageHtml = await manage.text();
assert.ok(manageHtml.includes('Manage resources') && manageHtml.includes('Sign out'));
const signOut = await fetch(`${origin}/manage`, { method: 'POST', body: actionForm(manageHtml), headers: { Cookie: cookie, Origin: origin }, redirect: 'manual' });
assert.equal(signOut.status, 303);
assert.ok(signOut.headers.getSetCookie().some(value => value.startsWith('pac_owner=;')), 'Sign-out did not clear the owner session.');
console.log(JSON.stringify({ origin, anonymousManagementBlocked: true, ownerSignIn: true, secureHttpOnlyCookie: true, ownerResourceList: true, signOut: true, contentChanged: false }));
