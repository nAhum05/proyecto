const Post = require('../models/post');
const User = require('../models/user');

// Crear publicación
exports.createPost = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        // H-05: validar el estado de la cuenta en el backend (no solo en el cliente).
        // Se bloquea tanto a usuarios baneados como suspendidos.
        if (user && (user.status === 'baneado' || user.status === 'suspendido')) {
            return res.status(403).json({
                message: 'Tu cuenta no tiene permisos para crear publicaciones.'
            });
        }

        const post = new Post({ content: req.body.content, author: req.user.id });
        await post.save();
        res.status(201).json(post);
    } catch (error) {
        res.status(500).json({ message: 'Error al publicar' });
    }
};

// Ver todas las publicaciones
exports.getPosts = async (req, res) => {
    try {
        // H-02: minimización de datos. Se excluye el _id del autor para no
        // exponer identificadores internos que faciliten la enumeración (H-01).
        const posts = await Post.find()
            .populate('author', 'firstName lastName role -_id')
            .sort({ createdAt: -1 });
        res.json(posts);
    } catch (error) {
        res.status(500).json({ message: 'Error al consultar publicaciones' });
    }
};