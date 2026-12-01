//Recibe la petición del formulario, valida la existencia del usuario, 
//genera el hash de la contraseña usando bcryptjs y la almacena.
//instale jsonwebtoke
const User = require('../models/user');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
  try {
    const { firstName, lastName, birthDate, email, password } = req.body;

    // H-06: validación en el servidor (no solo en el cliente, que es evitable).
    if (!firstName || !lastName || !birthDate || !email || !password) {
      return res.status(400).json({ message: 'Todos los campos son obligatorios.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: 'El formato del correo electrónico no es válido.' });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ message: 'La contraseña debe tener al menos 8 caracteres.' });
    }

    // 1. Verificar si el correo ya existe en la base de datos
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'El correo electrónico ya está registrado.' });
    }

    // 2. Generar el Hash de la contraseña
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 3. Crear el nuevo usuario con la contraseña ya encriptada
    const newUser = new User({
      firstName,
      lastName,
      birthDate,
      email,
      password: hashedPassword
    });

    // 4. Guardar en MongoDB
    await newUser.save();
    res.status(201).json({ message: 'Usuario registrado.' });

  } catch (error) {
    res.status(500).json({ message: 'Error en el servidor', error: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });

    // H-04 (enumeración de usuarios): mensaje genérico e idéntico cuando el
    // correo no existe o la contraseña es incorrecta, para no revelar qué
    // cuentas están registradas.
    if (!user) {
      return res.status(400).json({ message: 'Credenciales inválidas.' });
    }

    // 2. Comparar el hash antes de revelar cualquier dato del estado de la cuenta
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Credenciales inválidas.' });
    }

    // H-05: el estado de la cuenta se valida en el backend tras verificar las
    // credenciales. Ni suspendidos ni baneados pueden iniciar sesión.
    if (user.status === 'suspendido') {
      return res.status(403).json({
        message: 'Tu cuenta está suspendida. No puedes iniciar sesión.'
      });
    }
    if (user.status === 'baneado') {
      return res.status(403).json({
        message: 'Tu cuenta ha sido baneada. No puedes iniciar sesión.'
      });
    }

    // Registrar el inicio de sesión (historial + último acceso) en una sola escritura
    user.historialSesiones.push({ fecha: new Date() });
    user.ultimoInicioSesion = new Date();
    await user.save();
    
    //Agregue esta parte genera un Toke JWT con la iformación clave (ID y Rol)
    const token = jwt.sign(
      {id: user._id, role: user.role, firstName: user.firstName},
      process.env.JWT_SECRET || 'secreto',
      {expiresIn: '24h'}
    )

    // 3. Responder al frontend con el token si todo coincide
    res.status(200).json({
      message: 'Inicio de sesión exitoso.',
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        email: user.email,
        role: user.role,
        status: user.status,
        ultimoInicioSesion: user.ultimoInicioSesion
      }
    });

  } catch (error) {
    res.status(500).json({ message: 'Error server', error: error.message });
  }
};