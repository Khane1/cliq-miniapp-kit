// hooks.server.js
export async function handle({ event, resolve }) {
    const sessionToken = event.cookies.get('session');
    const uid = event.url.searchParams.get('uid');
    const phoneNumber = event.url.searchParams.get('phoneNumber');
    const code = event.url.searchParams.get('code');

    const cookieOpts = {
        path: '/',
        httpOnly: true,
        secure: import.meta.env.PROD,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 7
    };

    // The auth hand-off delivers the API token as `code`. Only write it when we
    // actually have one, otherwise every ordinary page load would overwrite the
    // stored token with null and break /api/savings.
    const incoming = code || sessionToken;
    const stored = event.cookies.get('customToken');
    if (incoming && incoming !== stored) {
        event.cookies.set('customToken', incoming, cookieOpts);
    }

    event.locals.user = {
        uid,
        phoneNumber
    };

    return await resolve(event);

}
