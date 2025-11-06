// Bandera para asegurar que el mensaje de bienvenida solo se muestre una vez
// SE ELIMINA LA BANDERA isFirstTimeOpened ya que usaremos la condición de si el chat está vacío.

document.addEventListener('DOMContentLoaded', () => {
    const chatbotContainer = document.getElementById('chatbot-container');
    const chatbotToggle = document.getElementById('chatbot-toggle');
    const chatbotClose = document.getElementById('chatbot-close');
    const chatbotInput = document.getElementById('chatbot-input');
    const chatbotSend = document.getElementById('chatbot-send');
    const chatbotBody = document.getElementById('chatbot-body');

    // Función de utilidad para verificar si el mensaje contiene alguna de las palabras clave dadas
    function includesAny(message, keywords) {
        return keywords.some(keyword => message.includes(keyword));
    }

    // --- Función para añadir mensajes al cuerpo del chat ---
    function addMessage(sender, message) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('chatbot-message', sender);
        messageDiv.textContent = message;
        chatbotBody.appendChild(messageDiv);
        chatbotBody.scrollTop = chatbotBody.scrollHeight; // Auto-scroll al final
    }

    // --- Lógica de respuesta del bot (Corregida con más palabras clave) ---
    function getBotResponse(userMessage) {
        userMessage = userMessage.toLowerCase(); // Convierte a minúsculas para facilitar la comparación

        // 1. Saludo
        const greetings = ["hola", "buen dia", "buenos dias", "saludo", "que tal"];
        if (includesAny(userMessage, greetings)) {
            return "Hola, soy el asistente virtual del Hospital Zabala. ¿En qué puedo ayudarte?";
        }

        // 2. Turnos / Citas (Más palabras clave para mayor flexibilidad)
        // Se añaden verbos de acción y sinónimos para capturar más intenciones.
        const appointments = [
            "turno", "cita", "citas", "pedir", "solicitar", 
            "agendar", "sacar", "quiero pedir un turno", "necesito un turno", 
            "reservar", "consulta"
        ];
        if (includesAny(userMessage, appointments)) {
            return "¿Qué tipo de especialidad te interesa? Odontología, Traumatología, Oftalmología, Cardiología, etc.";
        }

        // 3. ESPECIALIDADES (NUEVA LÓGICA: Pregunta sobre horarios)
        const specialties = [
            "odontologia", "traumatologia", "oftalmologia", "cardiologia", 
            "pediatria", "dermatologia" // Puedes añadir más especialidades aquí
        ];
        if (includesAny(userMessage, specialties)) {
            // Si el usuario nombra una especialidad, el bot responde con los horarios disponibles
            return "Perfecto. Los médicos de " + userMessage.match(new RegExp(specialties.join('|'), 'i'))[0].charAt(0).toUpperCase() + userMessage.match(new RegExp(specialties.join('|'), 'i'))[0].slice(1) + " tienen turnos disponibles en los siguientes horarios: Turno Mañana (09:00 - 12:00) y Turno Tarde (16:00 - 19:00).";
        }

        // 4. Horarios (Más palabras clave: 'cuando', 'que hora')
        const schedules = ["horario", "atencion", "abre", "cierra", "cuando", "que hora", "a que hora"];
        if (includesAny(userMessage, schedules)) {
            return "Nuestros horarios de atención son de Lunes a Viernes de 9:00 a 12:00 y de 16:00 a 19:00. Los fines de semana no hay atención.";
        }

        // 5. Contacto / Teléfono / Email
        const contact = ["contacto", "llamar", "telefono", "email", "mail"];
        if (includesAny(userMessage, contact)) {
            return "Puedes llamarnos al 0388 491-1200 o escribirnos a info@zabala.com.";
        }

        // 6. Dirección / Ubicación
        const location = ["direccion", "ubicacion", "donde estan", "lugar", "llegar","como llego","domicilio",];
        if (includesAny(userMessage, location)) {
            return "Nos encontramos en Leandro Alem, Perico ¡Te esperamos!";
        }

        // 7. Costos / Precios / Cobertura (Más palabras clave: 'prepaga', 'obra social', 'cubre', 'cuanto')
        const costs = ["costo", "precio", "cuanto sale", "prepaga", "obra social", "cubre", "cobertura", "cuanto"];
        if (includesAny(userMessage, costs)) {
            return "Para información sobre costos y cobertura, por favor, contacta directamente con administración o llama a nuestro número principal.";
        }
        
        // 8. Agradecimiento
        const thanks = ["gracias", "muchas gracias", "ok", "perfecto"];
        if (includesAny(userMessage, thanks)) {
            return "De nada. Si tienes más preguntas, no dudes en consultarme.";
        }

        // 9. Respuesta por defecto
        return "Lo siento, no entiendo tu pregunta. ¿Puedes reformularla o preguntarme sobre 'turnos', 'horarios', 'contacto' o 'dirección'?";
    }

    // --- Control de visibilidad del Chatbot ---
    chatbotToggle.addEventListener('click', () => {
        chatbotContainer.style.display = 'flex'; // Muestra el contenedor del chatbot
        chatbotToggle.style.display = 'none';    // Oculta el botón flotante
        chatbotInput.focus(); // Pone el foco en el input para escribir

        // Solo se añade el mensaje de bienvenida si el cuerpo del chat está vacío.
        if (chatbotBody.children.length === 0) {
            addMessage('bot', getBotResponse('hola'));
        }
    });

    chatbotClose.addEventListener('click', () => {
        chatbotContainer.style.display = 'none'; // Oculta el contenedor del chatbot
        chatbotToggle.style.display = 'flex';    // Muestra el botón flotante
    });

    // --- Funcionalidad de enviar mensaje ---
    function sendMessage() {
        const userMessage = chatbotInput.value.trim(); // Obtiene el texto y quita espacios
        if (userMessage) {
            addMessage('user', userMessage); // Muestra el mensaje del usuario
            chatbotInput.value = ''; // Limpia el input

            // Simula un pequeño retraso antes de la respuesta del bot
            setTimeout(() => {
                const botResponse = getBotResponse(userMessage);
                addMessage('bot', botResponse); // Muestra la respuesta del bot
            }, 700); // 700 milisegundos de delay
        }
    }

    // Event listeners para enviar mensaje (botón y tecla Enter)
    chatbotSend.addEventListener('click', sendMessage);
    chatbotInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });

    // Ocultar el contenedor del chatbot al inicio, solo mostrar el botón
    // Esto se mantiene para asegurar que el chat esté cerrado al cargar la página.
    chatbotContainer.style.display = 'none';
    if (chatbotToggle) {
        chatbotToggle.style.display = 'flex'; // Asegurarse de que el toggle esté visible
    }
});