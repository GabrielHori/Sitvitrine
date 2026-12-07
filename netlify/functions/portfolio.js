const { successResponse, errorResponse, optionsResponse } = require('./utils/shared');
const { getPortfolioPosts } = require('./utils/portfolio');

exports.handler = async event => {
    if (event.httpMethod === 'OPTIONS') return optionsResponse('GET, OPTIONS');
    if (event.httpMethod !== 'GET') return errorResponse('Méthode non autorisée', 405);

    try {
        const posts = await getPortfolioPosts({ publishedOnly: true });
        return successResponse({
            posts: posts.map(({ id, title, category, description, image_url, sort_order }) => ({
                id,
                title,
                category,
                description,
                image_url,
                sort_order
            }))
        });
    } catch (error) {
        console.error('Erreur portfolio public:', error);
        const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
        return errorResponse(statusCode < 500 ? error.message : 'Galerie temporairement indisponible.', statusCode);
    }
};
