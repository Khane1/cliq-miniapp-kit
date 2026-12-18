export function load({ locals }) {
    return {
        customToken: locals.customToken,
        user: locals.user
    };
}