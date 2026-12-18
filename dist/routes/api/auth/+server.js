import { json } from '@sveltejs/kit';

export async function POST({ request, locals }) {
    const auth = request.headers.get('Authorization');
    const token = auth?.replace('Bearer ', '');

    const data = await request.json();
   
    locals.user = {
        token,
        ...data
    };

    return json({ success: true });
}