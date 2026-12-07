const { randomUUID } = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const { sanitizeString } = require('./shared');

const BUCKET = 'portfolio-media';
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function getPortfolioClient() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
        const error = new Error('La configuration Supabase des réalisations est incomplète.');
        error.statusCode = 503;
        throw error;
    }

    return createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false }
    });
}

function publicImageUrl(client, imagePath) {
    if (typeof imagePath !== 'string') return '';

    if (/^images\/[a-zA-Z0-9._/-]+$/.test(imagePath) && !imagePath.includes('..')) {
        return `/${imagePath}`;
    }

    return client.storage.from(BUCKET).getPublicUrl(imagePath).data.publicUrl;
}

function serializePost(client, post) {
    return {
        ...post,
        image_url: publicImageUrl(client, post.image_path)
    };
}

async function getPortfolioPosts({ publishedOnly = false } = {}) {
    const client = getPortfolioClient();
    let query = client
        .from('portfolio_posts')
        .select('id, title, category, description, image_path, is_published, sort_order, created_at, updated_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

    if (publishedOnly) query = query.eq('is_published', true);

    const { data, error } = await query;
    if (error) {
        console.error('Erreur de chargement des réalisations:', error);
        throw new Error('Impossible de charger les réalisations.');
    }

    return data.map(post => serializePost(client, post));
}

function readImage(body) {
    if (body.image_data === undefined || body.image_data === null || body.image_data === '') {
        return null;
    }

    const formats = {
        'image/jpeg': { extension: 'jpg', matches: buffer => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
        'image/png': { extension: 'png', matches: buffer => buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
        'image/webp': { extension: 'webp', matches: buffer => buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' }
    };

    const format = formats[body.image_type];
    if (!format || typeof body.image_data !== 'string') {
        const error = new Error('Choisissez une image JPEG, PNG ou WebP valide.');
        error.statusCode = 400;
        throw error;
    }

    const encoded = body.image_data;
    if (encoded.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 8 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) {
        const error = new Error('La photo dépasse la taille maximale de 3 Mo ou est invalide.');
        error.statusCode = 400;
        throw error;
    }

    const buffer = Buffer.from(encoded, 'base64');
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES || !format.matches(buffer)) {
        const error = new Error('Le contenu de la photo ne correspond pas au format annoncé ou dépasse 3 Mo.');
        error.statusCode = 400;
        throw error;
    }

    return { buffer, contentType: body.image_type, extension: format.extension };
}

function validatePost(body) {
    const title = sanitizeString(body.title);
    const category = sanitizeString(body.category);
    const description = sanitizeString(body.description);
    const sortOrder = Number(body.sort_order ?? 0);

    if (title.length < 2 || title.length > 120) throw validationError('Le titre doit contenir entre 2 et 120 caractères.');
    if (category.length < 2 || category.length > 80) throw validationError('La catégorie doit contenir entre 2 et 80 caractères.');
    if (description.length < 5 || description.length > 800) throw validationError('La description doit contenir entre 5 et 800 caractères.');
    if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) throw validationError('L’ordre d’affichage doit être un nombre entier positif.');
    if (typeof body.is_published !== 'boolean') throw validationError('Choisissez si cette réalisation doit être publiée.');

    return { title, category, description, sort_order: sortOrder, is_published: body.is_published };
}

function validationError(message) {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
}

function validatePostId(postId) {
    if (typeof postId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(postId)) {
        throw validationError('Identifiant de réalisation invalide.');
    }
}

async function savePortfolioPost(body) {
    const client = getPortfolioClient();
    const values = validatePost(body);
    const image = readImage(body);
    const postId = body.postId || null;
    let previous = null;

    if (postId) {
        validatePostId(postId);
        const { data, error } = await client
            .from('portfolio_posts')
            .select('id, image_path')
            .eq('id', postId)
            .maybeSingle();
        if (error) throw new Error('Impossible de retrouver cette réalisation.');
        if (!data) throw validationError('Cette réalisation n’existe plus.');
        previous = data;
    } else if (!image) {
        throw validationError('Ajoutez une photo pour créer une réalisation.');
    }

    let newImagePath = null;
    if (image) {
        newImagePath = `posts/${randomUUID()}.${image.extension}`;
        const { error } = await client.storage
            .from(BUCKET)
            .upload(newImagePath, image.buffer, {
                contentType: image.contentType,
                cacheControl: '31536000',
                upsert: false
            });
        if (error) {
            console.error('Erreur d’envoi de la photo de réalisation:', error);
            throw new Error('Impossible d’envoyer la photo. Vérifiez la configuration du stockage.');
        }
    }

    const row = {
        ...values,
        ...(newImagePath ? { image_path: newImagePath } : {}),
        updated_at: new Date().toISOString()
    };

    const query = previous
        ? client.from('portfolio_posts').update(row).eq('id', postId)
        : client.from('portfolio_posts').insert(row);

    const { data, error } = await query
        .select('id, title, category, description, image_path, is_published, sort_order, created_at, updated_at')
        .single();

    if (error) {
        if (newImagePath) await client.storage.from(BUCKET).remove([newImagePath]);
        console.error('Erreur d’enregistrement de la réalisation:', error);
        throw new Error('Impossible d’enregistrer la réalisation. Vérifiez que la migration de la galerie est appliquée.');
    }

    if (newImagePath && previous?.image_path?.startsWith('posts/')) {
        const { error: removeError } = await client.storage.from(BUCKET).remove([previous.image_path]);
        if (removeError) console.error('Ancienne photo non supprimée:', removeError);
    }

    return serializePost(client, data);
}

async function setPortfolioPublication(postId, isPublished) {
    validatePostId(postId);
    if (typeof isPublished !== 'boolean') throw validationError('Statut de publication invalide.');

    const client = getPortfolioClient();
    const { data, error } = await client
        .from('portfolio_posts')
        .update({ is_published: isPublished, updated_at: new Date().toISOString() })
        .eq('id', postId)
        .select('id')
        .maybeSingle();

    if (error) throw new Error('Impossible de modifier la publication.');
    if (!data) throw validationError('Cette réalisation n’existe plus.');
}

async function deletePortfolioPost(postId) {
    validatePostId(postId);
    const client = getPortfolioClient();
    const { data: post, error: lookupError } = await client
        .from('portfolio_posts')
        .select('id, image_path')
        .eq('id', postId)
        .maybeSingle();

    if (lookupError) throw new Error('Impossible de retrouver cette réalisation.');
    if (!post) throw validationError('Cette réalisation n’existe plus.');

    const { error } = await client.from('portfolio_posts').delete().eq('id', postId);
    if (error) throw new Error('Impossible de supprimer cette réalisation.');

    if (post.image_path?.startsWith('posts/')) {
        const { error: removeError } = await client.storage.from(BUCKET).remove([post.image_path]);
        if (removeError) console.error('Photo de réalisation non supprimée:', removeError);
    }
}

module.exports = {
    getPortfolioPosts,
    savePortfolioPost,
    setPortfolioPublication,
    deletePortfolioPost
};
