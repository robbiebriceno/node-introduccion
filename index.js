

const fs = require('fs/promises');
const path = require('path');
const readline = require('readline');

const DB_PATH = path.join(__dirname, 'data.json');

const DEFAULT_CATEGORIES = ['Estudio', 'Trabajo', 'Personal'];

function createInterface() {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
}

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));
}

async function loadDB() {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const db = JSON.parse(raw);
    if (!db.tasks) db.tasks = [];
    if (typeof db.lastId !== 'number') db.lastId = 0;
    if (!Array.isArray(db.categories) || db.categories.length === 0) {
      db.categories = [...DEFAULT_CATEGORIES];
    }
    return db;
  } catch (err) {
    const db = { tasks: [], lastId: 0, categories: [...DEFAULT_CATEGORIES] };
    await saveDB(db);
    return db;
  }
}

async function saveDB(db) {
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function nextId(db) {
  db.lastId += 1;
  return db.lastId;
}

function formatTask(t) {
  const status = t.done ? '✅ COMPLETADA' : '⏳ PENDIENTE';
  const when = t.done && t.completedAt ? ` | fin: ${new Date(t.completedAt).toLocaleString()}` : '';
  return `[#${t.id}] [${t.category}] ${t.title} — ${status}\n    ${t.description || '(sin descripción)'}\n    creada: ${new Date(t.createdAt).toLocaleString()}${when}`;
}

function listTasks(tasks) {
  if (tasks.length === 0) {
    console.log('No hay tareas para mostrar.');
    return;
  }
  tasks.forEach((t) => {
    console.log(formatTask(t));
    console.log('-'.repeat(60));
  });
}

async function addTask(rl, db) {
  console.log('\n=== Agregar tarea ===');
  const title = await ask(rl, 'Título: ');
  const description = await ask(rl, 'Descripción (opcional): ');

  console.log(`Categorías disponibles: ${db.categories.join(', ')}`);
  let category = await ask(rl, 'Categoría (escribe una existente o una nueva): ');
  if (!category) category = 'General';

  if (!db.categories.map((c) => c.toLowerCase()).includes(category.toLowerCase())) {
    db.categories.push(category);
  }

  const task = {
    id: nextId(db),
    title,
    description,
    category,
    done: false,
    createdAt: Date.now(),
    completedAt: null
  };

  db.tasks.push(task);
  await saveDB(db);
  console.log('\nTarea agregada con éxito!');
}

async function markDone(rl, db) {
  console.log('\n=== Marcar como completada ===');
  const idStr = await ask(rl, 'Ingrese el ID de la tarea: ');
  const id = Number(idStr);
  if (!Number.isInteger(id)) {
    console.log('ID inválido.');
    return;
  }
  const task = db.tasks.find((t) => t.id === id);
  if (!task) {
    console.log('No existe una tarea con ese ID.');
    return;
  }
  if (task.done) {
    console.log('La tarea ya estaba completada.');
    return;
  }
  task.done = true;
  task.completedAt = Date.now();
  await saveDB(db);
  console.log('Tarea marcada como completada ✅');
}

async function listByCategory(rl, db) {
  console.log('\n=== Listar por categoría ===');
  console.log(`Categorías: ${db.categories.join(', ')}`);
  const cat = await ask(rl, 'Escribe la categoría a listar: ');
  const results = db.tasks.filter((t) => t.category.toLowerCase() === cat.toLowerCase());
  listTasks(results);
}

function listAll(db) {
  console.log('\n=== Todas las tareas ===');
  listTasks(db.tasks.sort((a, b) => a.id - b.id));
}

function listPending(db) {
  console.log('\n=== Tareas pendientes ===');
  listTasks(db.tasks.filter((t) => !t.done).sort((a, b) => a.id - b.id));
}

function listCompleted(db) {
  console.log('\n=== Tareas completadas ===');
  listTasks(db.tasks.filter((t) => t.done).sort((a, b) => a.id - b.id));
}

async function deleteTask(rl, db) { 
  console.log('\n=== Eliminar tarea (opcional) ===');
  const idStr = await ask(rl, 'ID a eliminar: ');
  const id = Number(idStr);
  if (!Number.isInteger(id)) return console.log('ID inválido.');
  const idx = db.tasks.findIndex((t) => t.id === id);
  if (idx === -1) return console.log('No existe una tarea con ese ID.');
  const [removed] = db.tasks.splice(idx, 1);
  await saveDB(db);
  console.log(`Tarea #${removed.id} eliminada.`);
}

async function showCategories(db) {
  console.log('\n=== Categorías ===');
  db.categories.forEach((c, i) => console.log(`${i + 1}. ${c}`));
}

async function addCategory(rl, db) {
  console.log('\n=== Agregar categoría ===');
  const name = await ask(rl, 'Nombre de la nueva categoría: ');
  if (!name) return console.log('Nombre inválido.');
  const exists = db.categories.map((c) => c.toLowerCase()).includes(name.toLowerCase());
  if (exists) return console.log('La categoría ya existe.');
  db.categories.push(name);
  await saveDB(db);
  console.log('Categoría agregada.');
}

async function main() {
  const rl = createInterface();
  const db = await loadDB();

  console.log('\n====================================');
  console.log('====================================');

  let exit = false;
  while (!exit) {
    console.log('\nMenú principal:');
    console.log('1) Agregar tarea');
    console.log('2) Listar TODAS');
    console.log('3) Listar PENDIENTES');
    console.log('4) Listar COMPLETADAS');
    console.log('5) Listar por CATEGORÍA');
    console.log('6) Marcar COMPLETADA');
    console.log('7) Ver CATEGORÍAS');
    console.log('8) Agregar CATEGORÍA');
    console.log('9) Eliminar tarea (opcional)');
    console.log('0) Salir');

    const choice = await ask(rl, 'Selecciona una opción: ');

    try {
      switch (choice) {
        case '1':
          await addTask(rl, db); break;
        case '2':
          listAll(db); break;
        case '3':
          listPending(db); break;
        case '4':
          listCompleted(db); break;
        case '5':
          await listByCategory(rl, db); break;
        case '6':
          await markDone(rl, db); break;
        case '7':
          await showCategories(db); break;
        case '8':
          await addCategory(rl, db); break;
        case '9':
          await deleteTask(rl, db); break;
        case '0':
          exit = true; break;
        default:
          console.log('Opción no válida. Intenta nuevamente.');
      }
    } catch (e) {
      console.error('Ocurrió un error:', e.message);
    }
  }

  rl.close();
  console.log('\n¡Hasta la próxima!');
}

main();
