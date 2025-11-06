// Carga las variables de entorno del archivo .env
require('dotenv').config();

// Importaciones de Express, MySQL, JWT y Cookies
const express = require('express');
const path = require('path');
// ! Importante: Usamos la API de promesas de mysql2 para trabajar con async/await
const mysql = require('mysql2/promise');
// Importamos bcryptjs para hashear contraseñas
const bcrypt = require('bcryptjs'); 
// ! Importamos NODEMAILER para el envío de correos
const nodemailer = require('nodemailer');
// ! NUEVO: Para crear tokens de sesión
const jwt = require('jsonwebtoken'); 
// ! NUEVO: Para manejar cookies de sesión
const cookieParser = require('cookie-parser'); 

const app = express();
const PORT = process.env.PORT || 3000;

// =======================================================================
// MIDDLEWARE GENERAL
// =======================================================================
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json()); // Para manejar peticiones JSON
app.use(express.urlencoded({ extended: true })); // Para manejar datos de formularios
app.use(cookieParser()); // ! NUEVO: Inicializa el middleware de cookies

// =======================================================================
// FUNCIÓN DE GESTIÓN DE TOKEN (JWT)
// =======================================================================

// Función para crear y enviar el token JWT en una cookie
const signToken = (id, res) => {
    // La clave secreta para el JWT está en el archivo .env
    const secret = process.env.JWT_SECRET;
    const expiryDays = process.env.JWT_EXPIRY_DAYS || 7;
    
    const token = jwt.sign({ id }, secret, {
        expiresIn: `${expiryDays}d`,
    });

    const cookieOptions = {
        expires: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000), // Expiración en milisegundos
        httpOnly: true, // ¡IMPORTANTE! La cookie no es accesible por JavaScript en el navegador (seguridad)
        secure: process.env.NODE_ENV === 'production', // Solo se envía sobre HTTPS en producción
        sameSite: 'Lax', // Protección CSRF
    };

    res.cookie('jwt', token, cookieOptions); // Envía la cookie al navegador
    return token;
};

// =======================================================================
// CONFIGURACIÓN DE NODEMAILER
// =======================================================================

// ! CONFIGURACIÓN CORREGIDA: Usamos host/port de .env en lugar de solo 'gmail' service
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST, 
    port: process.env.SMTP_PORT,
    secure: process.env.SMTP_PORT == 465, // True si es 465, false si es otro (ej: 587)
    auth: {
        user: process.env.EMAIL_USER, 
        pass: process.env.EMAIL_PASS 
    }
});


// Función para enviar el correo de bienvenida
async function sendWelcomeEmail(recipientEmail, userName) {
    const mailOptions = {
        from: `Hospital Arturo Zabala <${process.env.EMAIL_USER}>`, // El email del remitente
        to: recipientEmail,
        subject: '¡Bienvenido(a) a la Gestión de Turnos del Hospital Zabala!',
        html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
                <h2 style="color: #007bff;">¡Hola ${userName}!</h2>
                <p>Tu registro en el sistema de gestión de turnos del Hospital Arturo Zabala ha sido exitoso.</p>
                <p>Ya puedes iniciar sesión con tu DNI o correo electrónico y tu contraseña para solicitar tu turno.</p>
                <p style="margin-top: 20px;">¡Estamos para servirte!</p>
                <p>Atentamente,<br>El equipo del Hospital.</p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`[EMAIL] Correo de bienvenida enviado a: ${recipientEmail}`);
        return true;
    } catch (error) {
        // Añadimos más detalle para depuración
        console.error(`[EMAIL ERROR] No se pudo enviar el correo a ${recipientEmail}. Revisa SMTP_HOST, EMAIL_USER y EMAIL_PASS en .env:`, error.message);
        return false;
    }
}
// =======================================================================


// CONFIGURACIÓN DE LA CONEXIÓN A LA BASE DE DATOS MYSQL
let db;

// ¡AHORA USA LAS VARIABLES DE ENTORNO!
const dbConfig = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    multipleStatements: true
};

// Función para establecer la conexión (con manejo de reconexión)
async function connectDB() {
    try {
        if (db) {
            console.log("Conexión a la base de datos ya establecida.");
            return;
        }
        db = await mysql.createPool(dbConfig);
        await db.getConnection(); // Intenta obtener una conexión para verificar
        console.log("Conexión a la base de datos MySQL establecida correctamente.");
        await checkDatabaseStructure(db);
    } catch (error) {
        console.error("Error al conectar a la base de datos. Verifica tu archivo .env y el servidor MySQL (XAMPP):", error);
        // Podrías añadir lógica de reintento aquí si fuera necesario
    }
}

// Función para verificar y crear tablas si no existen
async function checkDatabaseStructure(pool) {
    try {
// SQL para crear la tabla 'Usuarios' (CORREGIDO: Usando template literals)
const createUsersTableSQL = `
    CREATE TABLE IF NOT EXISTS Usuarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        apellido VARCHAR(100) NOT NULL,
        dni VARCHAR(20) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
`;
        
// SQL para crear la tabla 'Especialidades' si no existe (MANTENIDO: Ya usa template literals)
const createSpecialtiesTableSQL = `
    CREATE TABLE IF NOT EXISTS Especialidades (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) UNIQUE NOT NULL
    );
`;
        
// SQL para crear la tabla 'Profesionales' si no existe (MANTENIDO: Ya usa template literals)
const createProfessionalsTableSQL = `
    CREATE TABLE IF NOT EXISTS Profesionales (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(100) NOT NULL,
        apellido VARCHAR(100) NOT NULL,
        especialidad_id INT,
        matricula VARCHAR(50) UNIQUE NOT NULL,
        FOREIGN KEY (especialidad_id) REFERENCES Especialidades(id)
    );
`;

// SQL para crear la tabla 'Citas' (Turnos) (MANTENIDO: Ya usa template literals)
const createAppointmentsTableSQL = `
    CREATE TABLE IF NOT EXISTS citas (
        id INT AUTO_INCREMENT PRIMARY KEY,
        usuario_id INT NOT NULL,
        profesional_id INT NOT NULL,
        fecha DATE NOT NULL,
        hora TIME NOT NULL,
        estado ENUM('PENDIENTE', 'CONFIRMADA', 'CANCELADA') DEFAULT 'PENDIENTE',
        FOREIGN KEY (usuario_id) REFERENCES Usuarios(id),
        FOREIGN KEY (profesional_id) REFERENCES Profesionales(id),
        UNIQUE KEY unique_cita (profesional_id, fecha, hora)
    );
        `;

        // Ejecutar todas las creaciones
        await pool.execute(createUsersTableSQL);
        await pool.execute(createSpecialtiesTableSQL);
        await pool.execute(createProfessionalsTableSQL);
        await pool.execute(createAppointmentsTableSQL);

        // Datos iniciales de especialidades (solo si la tabla está vacía)
        const [rows] = await pool.execute("SELECT COUNT(*) AS count FROM Especialidades;");
        if (rows[0].count === 0) {
            const initialSpecialtiesSQL = `
                INSERT INTO Especialidades (nombre) VALUES
                ('Cardiología'),
                ('Odontología'),
                ('Oftalmología'),
                ('Traumatología');
            `;
            await pool.execute(initialSpecialtiesSQL);
        }
        
        // Datos iniciales de profesionales (solo si la tabla está vacía)
        const [profRows] = await pool.execute("SELECT COUNT(*) AS count FROM Profesionales;");
        if (profRows[0].count === 0) {
            // Se usa el JOIN para encontrar el ID de la especialidad "Cardiología"
            // Insertamos todos los profesionales de tu lista (usando UNION ALL para eficiencia)
    const insertProfessionalsSQL = `
        INSERT INTO Profesionales (nombre, apellido, especialidad_id, matricula)
        SELECT 'Ana', 'García', E.id, 'MP4501' FROM Especialidades E WHERE E.nombre = 'Cardiología'
        UNION ALL
        SELECT 'Juan', 'Pérez', E.id, 'MP4502' FROM Especialidades E WHERE E.nombre = 'Odontología'
        UNION ALL
        -- ¡NUEVOS PROFESIONALES AGREGADOS!
        SELECT 'Marcos', 'Díaz', E.id, 'MP4503' FROM Especialidades E WHERE E.nombre = 'Odontología'
        UNION ALL
        SELECT 'Carolina', 'Ríos', E.id, 'MP4504' FROM Especialidades E WHERE E.nombre = 'Odontología'
        UNION ALL
        SELECT 'Gustavo', 'Luna', E.id, 'MP4505' FROM Especialidades E WHERE E.nombre = 'Traumatología'
        UNION ALL
        SELECT 'Laura', 'Flores', E.id, 'MP4506' FROM Especialidades E WHERE E.nombre = 'Traumatología'
        UNION ALL
        SELECT 'Ricardo', 'Sosa', E.id, 'MP4507' FROM Especialidades E WHERE E.nombre = 'Oftalmología'
        UNION ALL
        SELECT 'Valeria', 'Gómez', E.id, 'MP4508' FROM Especialidades E WHERE E.nombre = 'Oftalmología'
        UNION ALL
        SELECT 'Emilio', 'Núñez', E.id, 'MP4509' FROM Especialidades E WHERE E.nombre = 'Cardiología'
        UNION ALL
        SELECT 'Julia', 'Castro', E.id, 'MP4510' FROM Especialidades E WHERE E.nombre = 'Cardiología';
    `;
            await pool.execute(insertProfessionalsSQL);
        }


        console.log("Estructura de tablas y datos iniciales verificados/creados.");

    } catch (error) {
        console.error("Error verificando o creando la estructura de la base de datos:", error);
    }
}

// Conectar a la base de datos al iniciar el servidor
connectDB();


// =======================================================================
// MIDDLEWARE DE AUTENTICACIÓN (PROTECT)
// =======================================================================

const protect = async (req, res, next) => {
    let token;

    // 1. Obtener el token de la cookie
    if (req.cookies.jwt) {
        token = req.cookies.jwt;
    }

    // 2. Verificar si hay token
    if (!token) {
        // No hay token, redirigir al login
        return res.status(401).json({ 
            success: false, 
            message: 'No autorizado: Inicie sesión.', 
            redirectUrl: '/login.html' 
        });
    }

    // 3. Verificar el token (JWT)
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // 4. Buscar el usuario en la base de datos
       // ... (dentro de protect)
// 4. Buscar el usuario en la base de datos
// ! CORRECCIÓN: Ahora seleccionamos también 'dni' para que esté disponible en req.user para la ruta /me
const [rows] = await db.execute('SELECT id, nombre, apellido, dni FROM Usuarios WHERE id = ?', [decoded.id]);
// ...
        
        if (!rows.length) {
            return res.status(401).json({ success: false, message: 'Usuario no encontrado.' });
        }
        
        // 5. Adjuntar el usuario a la solicitud
        req.user = rows[0]; 
        
        next(); // Continuar a la ruta solicitada
    } catch (err) {
        // Token inválido o expirado
        res.clearCookie('jwt'); // Limpia la cookie inválida
        return res.status(401).json({ 
            success: false, 
            message: 'Sesión expirada o inválida. Inicie sesión nuevamente.', 
            redirectUrl: '/login.html' 
        });
    }
};

// =======================================================================
// RUTAS DE LA APLICACIÓN
// =======================================================================

// ! NUEVA RUTA: Obtener el nombre del usuario autenticado
app.get('/me', protect, (req, res) => {
    // Si llegamos aquí, el middleware 'protect' ya verificó el token y adjuntó req.user
   res.status(200).json({ 
        success: true, 
        nombre: req.user.nombre,
        apellido: req.user.apellido,
        dni: req.user.dni, // <--- CAMBIO CLAVE AÑADIDO
        userId: req.user.id
    });
});

// Ruta de registro de usuarios
app.post('/registro', async (req, res) => {
    const { nombre, apellido, dni, email, password } = req.body;

    // 1. Validar campos básicos
    if (!nombre || !apellido || !dni || !email || !password) {
        return res.status(400).json({ success: false, message: 'Todos los campos son obligatorios.' });
    }

    // 2. Hashear la contraseña
    let password_hash;
    try {
        // ! Corregido: Usamos bcrypt.hash con saltRounds
        const saltRounds = 10;
        password_hash = await bcrypt.hash(password, saltRounds);
    } catch (e) {
        console.error("Error al hashear la contraseña:", e);
        return res.status(500).json({ success: false, message: 'Error interno de seguridad.' });
    }

    // 3. Insertar en la base de datos
    const sql = `
        INSERT INTO Usuarios (nombre, apellido, dni, email, password_hash) 
        VALUES (?, ?, ?, ?, ?);
    `;
    const values = [nombre, apellido, dni, email, password_hash];

    try {
        await db.execute(sql, values);

        // 4. Enviar correo de bienvenida (NO ESPERAMOS QUE TERMINE, lo hacemos en segundo plano)
        sendWelcomeEmail(email, nombre); 
        
        // 5. Respuesta exitosa
        return res.status(200).json({ 
            success: true, 
            message: 'Registro exitoso. ¡Revisa tu correo de bienvenida!',
            email: email
        });

    } catch (error) {
        console.error("Error al registrar usuario:", error);
        
        // Manejo de error de duplicidad (código 1062 de MySQL)
        if (error.code === 'ER_DUP_ENTRY') {
            let message = 'El DNI o el correo electrónico ya están registrados.';
            if (error.sqlMessage.includes('dni')) {
                message = 'El DNI ingresado ya pertenece a una cuenta registrada.';
            } else if (error.sqlMessage.includes('email')) {
                message = 'El correo electrónico ingresado ya está en uso.';
            }
            return res.status(409).json({ success: false, message: message, code: 'ER_DUP_ENTRY' });
        }
        
        return res.status(500).json({ success: false, message: 'Error interno del servidor al registrar.' });
    }
});


// Ruta de login (LÓGICA COMPLETA CON JWT Y COOKIE)
app.post('/login', async (req, res) => {
    const { loginIdentifier, password } = req.body;
    
    // 1. Validar campos
    if (!loginIdentifier || !password) {
        return res.status(400).json({ success: false, message: 'Faltan credenciales (DNI/Email y Contraseña).' });
    }

    // 2. Buscar usuario por DNI o Email
    const sql = `
        SELECT id, nombre, password_hash 
        FROM Usuarios 
        WHERE dni = ? OR email = ?;
    `;
    const values = [loginIdentifier, loginIdentifier];

    try {
        const [rows] = await db.execute(sql, values);
        const user = rows[0];

        // 3. Verificar si el usuario existe
        if (!user) {
            return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
        }

        // 4. Comparar la contraseña ingresada con el hash almacenado
        const passwordMatch = await bcrypt.compare(password, user.password_hash);

        if (passwordMatch) {
            // ** LOGIN EXITOSO **
            // 5. Generar JWT y enviarlo en una cookie HTTP-ONLY
            signToken(user.id, res); 
            
            // 6. Respuesta exitosa con redirección
            return res.status(200).json({ 
                success: true, 
                message: `Bienvenido, ${user.nombre}. Redirigiendo...`,
                userId: user.id, 
                redirectUrl: '/turnos.html' 
            });

        } else {
            // ** CONTRASEÑA INCORRECTA **
            return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
        }

    } catch (error) {
        console.error("Error durante el login:", error);
        return res.status(500).json({ success: false, message: 'Error interno del servidor.' });
    }
});


// ! NUEVA RUTA: Logout (Cierre de Sesión)
app.post('/logout', (req, res) => {
    // 1. Limpiar la cookie JWT (establecer una expiración en el pasado)
    res.cookie('jwt', 'loggedout', {
        expires: new Date(Date.now() + 10 * 1000), // Expira en 10 segundos
        httpOnly: true
    });

    // 2. Respuesta exitosa
    res.status(200).json({ success: true, message: 'Sesión cerrada exitosamente.', redirectUrl: '/' });
});
// ! NUEVA RUTA: Confirmar y guardar un turno
app.post('/api/confirmar-turno', protect, async (req, res) => {
    // El middleware 'protect' ya verificó la sesión y adjuntó req.user
    const usuario_id = req.user.id; 

    // Los datos vienen del frontend
    const { doctor, especialidad, fecha, hora } = req.body; 

    // 1. LIMPIEZA CLAVE: Eliminar el prefijo "Dr. " o "Dra. " del nombre
    const nombreLimpio = doctor
        .replace(/^(Dr\.\s|Dra\.\s)/i, '') // Elimina "Dr. " o "Dra. " al inicio (insensible a mayúsculas)
        .trim(); 

    // 2. Buscar el ID del profesional usando el nombre limpio (Nombre y Apellido)
    const [profesionalRows] = await db.execute(
        // Concatenamos 'nombre' y 'apellido' en la BD y lo comparamos con el nombre limpio
        'SELECT id FROM Profesionales WHERE CONCAT(nombre, " ", apellido) = ?',
        [nombreLimpio]
    );

    if (!profesionalRows.length) {
        console.error(`Error: No se encontró el profesional con el nombre limpio: "${nombreLimpio}"`);
        // Asegúrate de que los 10 profesionales estén insertados en la tabla 'Profesionales'
        return res.status(404).json({ success: false, message: `El profesional ${doctor} no fue encontrado en el sistema.` });
    }

    const profesional_id = profesionalRows[0].id;

    // 3. Validación de Disponibilidad (para evitar reservas dobles)
    const [existentes] = await db.execute(
        // NOTA: Usamos la tabla 'citas' en minúscula
        'SELECT id FROM citas WHERE profesional_id = ? AND fecha = ? AND hora = ?',
        [profesional_id, fecha, hora]
    );

    if (existentes.length > 0) {
        return res.status(409).json({ success: false, message: 'El turno ya ha sido reservado por otro usuario.' });
    }

    // 4. Inserción Final del Turno en la tabla 'citas'
    const insertSQL = `
        INSERT INTO citas (usuario_id, profesional_id, fecha, hora, estado)
        VALUES (?, ?, ?, ?, 'CONFIRMADA');
    `;
    const insertValues = [usuario_id, profesional_id, fecha, hora];
    
    try {
        const [result] = await db.execute(insertSQL, insertValues);

        // 5. Respuesta de Éxito
        res.status(200).json({ 
            success: true, 
            message: 'Turno confirmado y guardado correctamente en la BD.', 
            citaId: result.insertId
        });

    } catch (error) {
        console.error("Error al guardar la cita:", error);
        res.status(500).json({ success: false, message: 'Error interno del servidor al procesar el turno.' });
    }
});
// =======================================================
// 📌 RUTA GET: /api/check-disponibilidad (Verifica si el turno está ocupado)
// =======================================================
app.get('/api/check-disponibilidad', async (req, res) => {
    // Los datos vienen de los parámetros de consulta (query) enviados por el frontend
    const { profesionalId, fecha, hora } = req.query;

    // 1. Validación de parámetros
    if (!profesionalId || !fecha || !hora) {
        return res.status(400).json({ success: false, message: 'Faltan parámetros (profesionalId, fecha, hora).' });
    }

    try {
        // 2. Consulta a la base de datos (SELECT)
        // Busca si ya existe una cita en la tabla 'citas' con esa combinación exacta
        const sql = 'SELECT id FROM citas WHERE profesional_id = ? AND fecha = ? AND hora = ? LIMIT 1';
        const [reservado] = await db.execute(sql, [profesionalId, fecha, hora]);

        // 3. Determinar el estado
        const estaOcupado = reservado.length > 0;

        // 4. Devolver la respuesta al frontend
        res.status(200).json({ 
            success: true,
            ocupado: estaOcupado // true si se encontró una cita, false si está libre
        });

    } catch (error) {
        console.error("Error al verificar disponibilidad:", error);
        res.status(500).json({ success: false, message: 'Error interno del servidor.' });
    }
});

// ! RUTA PROTEGIDA: Antes de servir 'turnos.html', se ejecuta el middleware 'protect'
app.get('/turnos.html', protect, (req, res) => {
    // Si el middleware 'protect' pasó, redirigimos al archivo HTML
    res.sendFile(path.join(__dirname, 'public', 'turnos.html'));
});
// ! NUEVA RUTA: Verificar si un slot de turno está ocupado
app.get('/api/check-disponibilidad', async (req, res) => {
    // Los datos vienen de los parámetros de consulta (query)
    const { profesionalId, fecha, hora } = req.query;

    if (!profesionalId || !fecha || !hora) {
        return res.status(400).json({ success: false, message: 'Faltan parámetros (profesionalId, fecha, hora).' });
    }

    try {
        // Consulta la tabla 'citas' para ver si ya existe una reserva con esos 3 parámetros
        const [reservado] = await db.execute(
            'SELECT id FROM citas WHERE profesional_id = ? AND fecha = ? AND hora = ? LIMIT 1',
            [profesionalId, fecha, hora]
        );

        const estaOcupado = reservado.length > 0;

        res.status(200).json({ 
            success: true,
            ocupado: estaOcupado // Devuelve 'true' si está ocupado, 'false' si está libre
        });

    } catch (error) {
        console.error("Error al verificar disponibilidad:", error);
        res.status(500).json({ success: false, message: 'Error interno del servidor.' });
    }
});


// Iniciar el servidor
app.listen(PORT, () => {
    console.log(`Servidor Express corriendo en http://localhost:${PORT}`);
});

