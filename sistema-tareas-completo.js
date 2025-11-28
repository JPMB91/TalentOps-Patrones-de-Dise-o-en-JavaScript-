// Sistema completo de gestión de tareas usando múltiples patrones de diseño

// Patron command
class Comando {
  ejecutar() {
    throw new Error("Método ejecutar() debe ser implementado");
  }

  deshacer() {
    throw new Error("Método deshacer() debe ser implementado");
  }

  obtenerDescripcion() {
    return "Comando genérico";
  }
}

class ComandoCrearTarea extends Comando {
  constructor(gestor, tipo, datos) {
    super();
    this.gestor = gestor;
    this.tipo = tipo;
    this.datos = datos;
    this.tareaCreada = null;
  }

  ejecutar() {
    const fabrica = new FabricaTareas();
    this.tareaCreada = fabrica.crearTarea(this.tipo, {
      id: this.gestor.siguienteId++,
      ...this.datos,
      fechaCreacion: new Date(),
    });

    this.gestor.tareas.set(this.tareaCreada.id, this.tareaCreada);
    this.gestor.notificar("tarea_creada", this.tareaCreada);
  }

  deshacer() {
    if (this.tareaCreada) {
      this.gestor.tareas.delete(this.tareaCreada.id);
      this.gestor.notificar("tarea_eliminada", this.tareaCreada);
    }
  }

  obtenerDescripcion() {
    return `Crear tareas: ${this.datos.titulo}`;
  }
}

class ComandoEliminarTarea extends Comando {
  constructor(gestor, idTarea) {
    super();
    this.gestor = gestor;
    this.idTarea = idTarea;
    this.tareaEliminada = null;
  }

  ejecutar() {
    this.tareaEliminada = this.gestor.tareas.get(this.idTarea);
    if (this.tareaEliminada) {
      this.gestor.tareas.delete(this.idTarea);
      this.gestor.notificar("tarea_eliminada", this.tareaEliminada);
      return true;
    }
    return false;
  }
  deshacer() {
    if (this.tareaEliminada) {
      this.gestor.tareas.set(this.idTarea, this.tareaEliminada);
      this.gestor.notificar("tarea_restaurada", this.tareaEliminada);
    }
  }
  obtenerDescripcion() {
    return `Eliminar tarea: "${this.tareaEliminada?.titulo || this.idTarea}"`;
  }
}

class ComandoActualizarTarea extends Comando {
  constructor(gestor, idTarea, nuevosDatos) {
    super();

    this.gestor = gestor;
    this.idTarea = idTarea;
    this.nuevosDatos = nuevosDatos;
    this.estadoAnterior = {};
  }

  ejecutar() {
    const tarea = this.gestor.tareas.get(this.idTarea);
    if (!tarea) return false;

    Object.keys(this.nuevosDatos).forEach((key) => {
      this.estadoAnterior[key] = tarea[key];
    });

    Object.assign(tarea, this.nuevosDatos);
    this.gestor.notificar("tarea_actualizada", tarea);
    return true;
  }
  deshacer() {
    const tarea = this.gestor.tareas.get(this.idTarea);
    if (tarea) {
      Object.assign(tarea, this.estadoAnterior);
      this.gestor.notificar("tarea_actualizada", tarea);
    }
  }
  obtenerDescripcion() {
    const tarea = this.gestor.tareas.get(this.idTarea);
    return `Actualizar tarea: "${tarea?.titutlo || this.idTarea}"`;
  }
}

// Comando para completar una tarea
class ComandoCompletarTarea extends Comando {
  constructor(gestor, idTarea) {
    super();
    this.gestor = gestor;
    this.idTarea = idTarea;
    this.estadoAnterior = false;
  }

  ejecutar() {
    const tarea = this.gestor.tareas.get(this.idTarea);
    if (!tarea) return false;

    this.estadoAnterior = tarea.completada;
    tarea.completada = true;
    this.gestor.notificar("tarea_completada", tarea);

    return true;
  }

  deshacer() {
    const tarea = this.gestor.tareas.get(this.idTarea);
    if (tarea) {
      tarea.completada = this.estadoAnterior;
      this.gestor.notificar("tarea_actualizada", tarea);
    }
  }

  obtenerDescripcion() {
    const tarea = this.gestor.tareas.get(this.idTarea);
    return `Completar tarea: "${tarea?.titulo || this.idTarea}"`;
  }
}

class GestorHistorial {
  constructor() {
    this.historial = [];
    this.indiceActual = -1;
  }

  puedeDeshacer() {
    return this.indiceActual >= 0;
  }

  puedeReHacer() {
    return this.indiceActual < this.historial.length - 1;
  }

  ejecutarComando(comando) {
    if (this.indiceActual < this.historial.length - 1) {
      this.historial = this.historial.slice(0, this.indiceActual + 1);
    }
    const resultado = comando.ejecutar();
    this.historial.push(comando);
    this.indiceActual++;
    console.log(`Ejecutando: ${comando.obtenerDescripcion()}`);
    return resultado;
  }

  deshacer() {
    if (!this.puedeDeshacer()) {
      console.log("No hay acciones para deshacer");
      return false;
    }

    const comando = this.historial[this.indiceActual];
    comando.deshacer();
    this.indiceActual--;

    console.log(`Deshecho: ${comando.obtenerDescripcion()}`);
    return true;
  }
  rehacer() {
    if (!this.puedeReHacer) {
      console.log("No hay acciones para rehacer");
      return false;
    }
    this.indiceActual++;
    const comando = this.historial.indiceActual;
    comando.ejecutar();
    console.log(`accion_rehecha: ${comando.obtenerDescripcion()}`);
  }

  obtenerHistorial() {
    return this.historial.map((c, index) => ({
      comando: c.obtenerDescripcion(),
      actual: index === this.indiceActual,
      ejecutando: index <= this.indiceActual,
    }));
  }

  limpiarHistorial() {
    this.historial = [];
    this.indiceActual = -1;
  }
}

// 1. Singleton para el gestor principal
class GestorTareas {
  constructor() {
    if (GestorTareas.instancia) {
      return GestorTareas.instancia;
    }

    this.tareas = new Map();
    this.siguienteId = 1;
    this.observadores = new Set();
    this.historial = new GestorHistorial();
    GestorTareas.instancia = this;
  }

  // Observer Pattern: notificar cambios
  suscribir(observador) {
    this.observadores.add(observador);
  }

  desuscribir(observador) {
    this.observadores.delete(observador);
  }

  notificar(evento, datos) {
    this.observadores.forEach((observador) => {
      try {
        if (typeof observador === "function") {
          observador(evento, datos);
        } else {
          observador.notificar(evento, datos);
        }
      } catch (error) {
        console.error("Error en observador:", error);
      }
    });
  }

  // Factory Pattern: crear tareas de diferentes tipos
  crearTarea(tipo, datos) {
    const comando = new ComandoCrearTarea(this, tipo, datos);
    return this.historial.ejecutarComando(comando);
  }

  obtenerTarea(id) {
    return this.tareas.get(id);
  }

  actualizarTarea(id, cambios) {
    const comando = new ComandoActualizarTarea(this, id, cambios);
    return this.historial.ejecutarComando(comando);
  }

  eliminarTarea(id) {
    const comando = new ComandoEliminarTarea(this, id);
    return this.historial.ejecutarComando(comando);
  }

  completarTarea(id) {
    const comando = new ComandoCompletarTarea(this, id);
    return this.historial.ejecutarComando(comando);
  }

  obtenerTareas(filtro = {}) {
    let tareas = Array.from(this.tareas.values());

    if (filtro.completada !== undefined) {
      tareas = tareas.filter((t) => t.completada === filtro.completada);
    }

    if (filtro.prioridad) {
      tareas = tareas.filter((t) => t.prioridad === filtro.prioridad);
    }

    if (filtro.tipo) {
      tareas = tareas.filter((t) => t.tipo === filtro.tipo);
    }

    return tareas;
  }

  obtenerEstadisticas() {
    const tareas = Array.from(this.tareas.values());
    return {
      total: tareas.length,
      completadas: tareas.filter((t) => t.completada).length,
      pendientes: tareas.filter((t) => !t.completada).length,
      porTipo: tareas.reduce((acc, t) => {
        acc[t.tipo] = (acc[t.tipo] || 0) + 1;
        return acc;
      }, {}),
      porPrioridad: tareas.reduce((acc, t) => {
        acc[t.prioridad] = (acc[t.prioridad] || 0) + 1;
        return acc;
      }, {}),
    };
  }
}

// 2. Factory Pattern para crear diferentes tipos de tareas
class FabricaTareas {
  crearTarea(tipo, datosBase) {
    switch (tipo.toLowerCase()) {
      case "basica":
        return new TareaBasica(datosBase);
      case "con-fecha-limite":
        return new TareaConFechaLimite(datosBase);
      case "recurrente":
        return new TareaRecurrente(datosBase);
      case "con-subtareas":
        return new TareaConSubtareas(datosBase);
      default:
        throw new Error(`Tipo de tarea '${tipo}' no soportado`);
    }
  }
}

// 3. Clases para diferentes tipos de tareas (usando herencia)
class TareaBasica {
  constructor({ id, titulo, descripcion = "", prioridad = "media" }) {
    this.id = id;
    this.titulo = titulo;
    this.descripcion = descripcion;
    this.prioridad = prioridad;
    this.completada = false;
    this.fechaCreacion = new Date();
    this.tipo = "basica";
  }

  completar() {
    this.completada = true;
    return true;
  }

  obtenerInformacion() {
    return {
      id: this.id,
      titulo: this.titulo,
      descripcion: this.descripcion,
      prioridad: this.prioridad,
      completada: this.completada,
      tipo: this.tipo,
      fechaCreacion: this.fechaCreacion,
    };
  }
}

class TareaConFechaLimite extends TareaBasica {
  constructor(datos) {
    super(datos);
    this.fechaLimite = datos.fechaLimite;
    this.tipo = "con-fecha-limite";
  }

  estaVencida() {
    return new Date() > this.fechaLimite && !this.completada;
  }

  diasRestantes() {
    const diferencia = this.fechaLimite - new Date();
    return Math.ceil(diferencia / (1000 * 60 * 60 * 24));
  }

  obtenerInformacion() {
    return {
      ...super.obtenerInformacion(),
      fechaLimite: this.fechaLimite,
      estaVencida: this.estaVencida(),
      diasRestantes: this.diasRestantes(),
    };
  }
}

class TareaRecurrente extends TareaBasica {
  constructor(datos) {
    super(datos);
    this.intervalo = datos.intervalo || "diario"; // diario, semanal, mensual
    this.ocurrencias = datos.ocurrencias || 1;
    this.ocurrenciaActual = 1;
    this.tipo = "recurrente";
  }

  completar() {
    this.ocurrenciaActual++;
    if (this.ocurrenciaActual > this.ocurrencias) {
      this.completada = true;
    }
    return this.ocurrenciaActual <= this.ocurrencias;
  }

  obtenerInformacion() {
    return {
      ...super.obtenerInformacion(),
      intervalo: this.intervalo,
      ocurrencias: this.ocurrencias,
      ocurrenciaActual: this.ocurrenciaActual,
      progreso: `${this.ocurrenciaActual}/${this.ocurrencias}`,
    };
  }
}

class TareaConSubtareas extends TareaBasica {
  constructor(datos) {
    super(datos);
    this.subtareas = datos.subtareas || [];
    this.tipo = "con-subtareas";
  }

  agregarSubtarea(titulo, descripcion = "") {
    this.subtareas.push({
      id: Date.now(),
      titulo,
      descripcion,
      completada: false,
    });
  }

  completarSubtarea(idSubtarea) {
    const subtarea = this.subtareas.find((st) => st.id === idSubtarea);
    if (subtarea) {
      subtarea.completada = true;

      // Si todas las subtareas están completas, completar la tarea principal
      const todasCompletas = this.subtareas.every((st) => st.completada);
      if (todasCompletas) {
        this.completada = true;
      }

      return true;
    }
    return false;
  }

  obtenerInformacion() {
    const subtareasCompletas = this.subtareas.filter(
      (st) => st.completada
    ).length;
    return {
      ...super.obtenerInformacion(),
      subtareas: this.subtareas,
      progresoSubtareas: `${subtareasCompletas}/${this.subtareas.length}`,
    };
  }
}

// 4. Observadores (Observer Pattern)
class ObservadorConsola {
  notificar(evento, datos) {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`[${timestamp}] ${evento}:`, datos.titulo || datos.id);
  }
}

class ObservadorEstadisticas {
  constructor() {
    this.eventos = [];
  }

  notificar(evento, datos) {
    this.eventos.push({ evento, datos, timestamp: new Date() });
  }

  obtenerEstadisticas() {
    return {
      totalEventos: this.eventos.length,
      eventosPorTipo: this.eventos.reduce((acc, e) => {
        acc[e.evento] = (acc[e.evento] || 0) + 1;
        return acc;
      }, {}),
    };
  }
}

// Demostración completa del sistema
console.log("🚀 DEMOSTRACIÓN: SISTEMA COMPLETO DE GESTIÓN DE TAREAS\n");

// Crear instancia singleton
const gestor = new GestorTareas();

// Configurar observadores
const observadorConsola = new ObservadorConsola();
const observadorEstadisticas = new ObservadorEstadisticas();

gestor.suscribir(observadorConsola);
gestor.suscribir(observadorEstadisticas);

// Crear diferentes tipos de tareas
console.log("📝 Creando tareas de diferentes tipos...");

const tareaBasica = gestor.crearTarea("basica", {
  titulo: "Aprender JavaScript",
  descripcion: "Completar el curso de fundamentos",
  prioridad: "alta",
});

const tareaConFecha = gestor.crearTarea("con-fecha-limite", {
  titulo: "Entregar proyecto",
  descripcion: "Proyecto final del módulo",
  prioridad: "alta",
  fechaLimite: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 días
});

const tareaRecurrente = gestor.crearTarea("recurrente", {
  titulo: "Hacer ejercicio",
  descripcion: "30 minutos de ejercicio diario",
  prioridad: "media",
  intervalo: "diario",
  ocurrencias: 7,
});

const tareaConSubtareas = gestor.crearTarea("con-subtareas", {
  titulo: "Preparar presentación",
  descripcion: "Presentación para el cliente",
  prioridad: "alta",
});

// Agregar subtareas
tareaConSubtareas.agregarSubtarea(
  "Investigar cliente",
  "Revisar información del cliente"
);
tareaConSubtareas.agregarSubtarea("Crear slides", "Diseñar presentación");
tareaConSubtareas.agregarSubtarea(
  "Practicar presentación",
  "Ensayar ante el equipo"
);

console.log("\n📊 ESTADÍSTICAS INICIALES:");

console.log(gestor.obtenerEstadisticas());

console.log("\n MODIFICANDO TAREAS\n");

gestor.actualizarTarea(tareaBasica.id, { prioridad: "urgente" });
gestor.completarTarea(tareaConFecha.id);
gestor.actualizarTarea(tareaRecurrente.id, {
  descripcion: "45 minutos de ejercicio",
});

console.log("\n DESHACIENDO OPERACIONES\n");

gestor.deshacer(); // Deshacer actualización de descripción
gestor.deshacer(); // Deshacer completar tarea
gestor.deshacer(); // Deshacer cambio de prioridad

console.log("\n  REHACIENDO OPERACIONES\n");

gestor.rehacer(); // Rehacer cambio de prioridad
gestor.rehacer(); // Rehacer completar tarea

console.log("\n COMPLETANDO TAREAS...");

console.log("\n📊 ESTADÍSTICAS FINALES:");
console.log(gestor.obtenerEstadisticas());

console.log("\n📋 TAREAS PENDIENTES:");
const pendientes = gestor.obtenerTareas({ completada: false });
pendientes.forEach((tarea) => {
  console.log(`- ${tarea.titulo} (${tarea.tipo})`);
});

console.log("\n📈 EVENTOS REGISTRADOS:");
console.log(observadorEstadisticas.obtenerEstadisticas());

console.log("\n🎯 Sistema de gestión de tareas completado exitosamente!");
