const jwt = require('jsonwebtoken');
const {
    successResponse,
    errorResponse,
    optionsResponse
} = require('./utils/shared');
const {
    getPortfolioPosts,
    savePortfolioPost,
    setPortfolioPublication,
    deletePortfolioPost
} = require('./utils/portfolio');

function verifyAdminToken(authHeader) {
    if (!authHeader || !authHeader.startsWith('Bearer ') || !process.env.JWT_SECRET) return false;
    try {
        const decoded = jwt.verify(authHeader.slice(7).trim(), process.env.JWT_SECRET);
        return decoded?.admin === true;
    } catch {
        return false;
    }
}

exports.handler = async event => {
    if (event.httpMethod === 'OPTIONS') return optionsResponse();
    if (!verifyAdminToken(event.headers?.authorization)) return errorResponse('Non autorisé', 401);

    try {
        if (event.httpMethod === 'GET') {
            return successResponse({ posts: await getPortfolioPosts() });
        }

        if (event.httpMethod !== 'POST') return errorResponse('Méthode non autorisée', 405);
        if (typeof event.body === 'string' && event.body.length > 4300000) {
            return errorResponse('La photo dépasse la taille maximale autorisée.', 413);
        }

        let body;
        try {
            body = JSON.parse(event.body || '{}');
        } catch {
            return errorResponse('Format JSON invalide', 400);
        }

        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            return errorResponse('Données invalides', 400);
        }

        if (body.action === 'save') {
            const post = await savePortfolioPost(body);
            return successResponse({ post, message: 'Réalisation enregistrée.' });
        }

        if (body.action === 'publish') {
            await setPortfolioPublication(body.postId, body.is_published);
            return successResponse({ message: 'Publication mise à jour.' });
        }

        if (body.action === 'delete') {
            await deletePortfolioPost(body.postId);
            return successResponse({ message: 'Réalisation supprimée.' });
        }

        return errorResponse('Action non reconnue', 400);
    } catch (error) {
        console.error('Erreur admin-portfolio:', error);
        const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
        return errorResponse(statusCode < 500 ? error.message : 'Erreur serveur lors de la gestion des réalisations.', statusCode);
    }
};
