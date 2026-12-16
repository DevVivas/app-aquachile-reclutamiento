/**
 * Contenido de los tutoriales por rol. Un rol aparece en el menú solo si tiene uno aquí.
 * Para agregar otro (p. ej. analista), suma una entrada con la misma forma.
 */
export const TUTORIALS = {
  evaluador: {
    intro: 'Cómo revisar tus casos y preparar cada evaluación psicolaboral.',
    steps: [
      {
        title: 'Empieza por tu próximo caso',
        text: 'En “Mis evaluaciones”, la tarjeta “Tu próximo caso” muestra el caso abierto que lleva más tiempo esperando, con su cargo y estado.',
      },
      {
        title: 'Filtra tu lista',
        text: 'Presiona “Por iniciar”, “En curso” o “Finalizados” para ver solo esos casos. Con “Mis casos” vuelves a verlos todos.',
      },
      {
        title: 'Descarga la plantilla',
        text: 'En “Plantillas de evaluación”, presiona “Descargar” junto a la que necesitas. Usa siempre la versión que aparece ahí, porque es la vigente.',
      },
      {
        title: 'Evalúa a todos con los mismos criterios',
        text: 'Aplica la misma pauta a quienes postulan al mismo cargo y apoya cada conclusión en algo que la persona dijo, hizo o acreditó. No consideres edad, género, nacionalidad, apariencia ni estado civil.',
      },
      {
        title: 'Cuida la información',
        text: 'Los datos de los candidatos son confidenciales. No los compartas fuera del equipo y cierra sesión al terminar, sobre todo en un computador compartido.',
      },
    ],
    questions: [
      {
        question: 'No veo un caso que me asignaron',
        answer: 'Solo aparecen los casos en los que figuras como responsable. Pide que revisen la asignación.',
      },
      {
        question: 'No hay plantillas para descargar',
        answer: 'Todavía no se ha publicado ninguna. Avísale a un administrador.',
      },
    ],
  },
  jefatura: {
    intro: 'Cómo seguir las evaluaciones de tu área.',
    steps: [
      {
        title: 'Mira el resumen de tu área',
        text: 'Los indicadores del panel muestran cuántos candidatos hay y cuántas evaluaciones están pendientes, en proceso o finalizadas. Solo incluyen solicitudes de tu área.',
      },
      {
        title: 'Filtra por estado',
        text: 'Presiona un indicador para ver solo esas solicitudes en la lista. Con “Total de candidatos” vuelves a verlas todas.',
      },
      {
        title: 'Entiende los estados',
        text: '“Pendiente” significa que la evaluación aún no comienza; “En evaluación”, que se está realizando; “Completada”, que ya terminó; y “Descartada”, que la postulación no continuó.',
      },
      {
        title: 'Revisa quién está a cargo',
        text: 'La columna “Responsable” muestra quién lleva cada caso. Si dice “Sin asignar”, todavía nadie lo ha tomado.',
      },
      {
        title: 'Cuida la información',
        text: 'Los datos de los candidatos son confidenciales. No los compartas fuera del proceso y cierra sesión al terminar.',
      },
    ],
    questions: [
      {
        question: '¿Puedo cambiar el estado de una solicitud?',
        answer: 'No. Tu acceso es solo de lectura. Si ves un error, avísale a la persona responsable del caso.',
      },
      {
        question: '¿Por qué no veo los CV?',
        answer: 'Tu rol muestra el avance del proceso, pero no los documentos personales de los candidatos.',
      },
      {
        question: 'Falta una solicitud de mi área',
        answer: 'Puede estar registrada en otra familia de cargo. Pide que revisen ese dato.',
      },
    ],
  },
}
