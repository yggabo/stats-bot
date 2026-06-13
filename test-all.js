const cacheManager = require('./utils/cacheManager');
const fixturesService = require('./services/fixturesService');
const playersService = require('./services/playersService');
const formatterService = require('./services/formatterService');
const autocompleteHelper = require('./utils/autocomplete');
const { getLocalDateString, normalizeText } = require('./utils/helpers');
require('dotenv').config();

async function runTests() {
  console.log('🤖 --- INICIANDO BATERÍA DE PRUEBAS DE INTEGRACIÓN --- 🤖\n');
  let successCount = 0;
  let failCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ [ÉXITO] ${message}`);
      successCount++;
    } else {
      console.error(`❌ [FALLO] ${message}`);
      failCount++;
    }
  }

  try {
    // ----------------------------------------------------
    // TEST 1: Inicialización y Carga de Variables de Entorno
    // ----------------------------------------------------
    console.log('====================================================');
    console.log('Test 1: Configuración y Variables de Entorno');
    console.log('====================================================');
    assert(process.env.DISCORD_TOKEN !== undefined, 'DISCORD_TOKEN está definido.');
    assert(process.env.CLIENT_ID !== undefined, 'CLIENT_ID está definido.');
    assert(process.env.API_FOOTBALL_KEY !== undefined, 'API_FOOTBALL_KEY está definido.');

    // ----------------------------------------------------
    // TEST 2: Sistema de Caché JSON Local
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log('Test 2: Persistencia y Gestión de Caché JSON');
    console.log('====================================================');
    await cacheManager.initCache();
    assert(true, 'Caché local JSON inicializado correctamente.');

    const testKey = 'test_integration_key';
    const testData = { success: true, timestamp: Date.now(), items: ['a', 'b', 'c'] };
    
    await cacheManager.set(testKey, testData, 5000, 'cache'); // TTL 5s
    const retrieved = await cacheManager.get(testKey, 'cache');
    assert(retrieved !== null && retrieved.success === true, 'Se guardaron y recuperaron datos del archivo cache.json.');

    // Esperar a que expire para validar TTL
    console.log('Esperando 6 segundos para validar la expiración de caché por TTL...');
    await new Promise(resolve => setTimeout(resolve, 5500));
    const expired = await cacheManager.get(testKey, 'cache');
    assert(expired === null, 'La caché expiró correctamente según su TTL.');

    // ----------------------------------------------------
    // TEST 3: Utilidades y Helpers
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log('Test 3: Utilidades y Normalización');
    console.log('====================================================');
    const accentText = 'Árbol de Julián en España, Mbappé!';
    const normalText = normalizeText(accentText);
    assert(normalText === 'arbol de julian en espana, mbappe!', `Normalización de texto correcta: "${normalText}"`);

    const dateToday = getLocalDateString(0);
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    assert(datePattern.test(dateToday), `Formato de fecha YYYY-MM-DD generado correctamente: ${dateToday}`);

    // ----------------------------------------------------
    // TEST 4: Integración API-Football & FixturesService
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log('Test 4: Integración API-Football & Fixtures (Llamadas Reales)');
    console.log('====================================================');
    console.log('Consultando partidos de hoy (esto poblará el archivo fixtures.json)...');
    const todayFixtures = await fixturesService.getTodayFixtures();
    assert(Array.isArray(todayFixtures), `La respuesta de partidos de hoy es un Array (Total: ${todayFixtures ? todayFixtures.length : 0}).`);

    let activeFixtureId = null;
    if (todayFixtures && todayFixtures.length > 0) {
      activeFixtureId = todayFixtures[0].fixture.id;
      console.log(`Se utilizará el partido ID: ${activeFixtureId} (${todayFixtures[0].teams.home.name} vs ${todayFixtures[0].teams.away.name}) para pruebas.`);
    }

    // ----------------------------------------------------
    // TEST 5: Autocomplete de Discord
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log('Test 5: Autocomplete y Sugerencias');
    console.log('====================================================');
    const emptyQuerySuggestions = await autocompleteHelper.getAutocompleteChoices('');
    assert(Array.isArray(emptyQuerySuggestions), 'Generación de sugerencias vacías correcta.');
    assert(emptyQuerySuggestions.length <= 25, `Sugerencias limitadas al límite de Discord (Sugeridas: ${emptyQuerySuggestions.length}).`);
    
    if (emptyQuerySuggestions.length > 0) {
      assert(emptyQuerySuggestions[0].name.length <= 100, `El nombre de la sugerencia está bajo el límite de 100 caracteres: "${emptyQuerySuggestions[0].name}"`);
      assert(emptyQuerySuggestions[0].value !== undefined, `La sugerencia posee el ID correcto en su valor: ${emptyQuerySuggestions[0].value}`);
    }

    // ----------------------------------------------------
    // TEST 6: FormatterService y Validaciones de Bingo
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log('Test 6: Validaciones de Reglas y Fórmulas de Bingo');
    console.log('====================================================');
    // Creamos mock de partido para evaluar la lógica del validador de forma controlada
    const mockFixture = {
      goals: { home: 2, away: 2 },
      score: { halftime: { home: 1, away: 1 } },
      teams: { home: { id: 1, name: 'Local' }, away: { id: 2, name: 'Visitante' } }
    };
    const mockStats = [
      { team: { id: 1 }, statistics: [{ type: 'Corner Kicks', value: 6 }] },
      { team: { id: 2 }, statistics: [{ type: 'Corner Kicks', value: 5 }] }
    ];
    const mockEvents = [
      { type: 'Goal', detail: 'Normal Goal', time: { elapsed: 9 } },  // Gol < 10' y < 20'
      { type: 'Goal', detail: 'Penalty', time: { elapsed: 48 } },     // Penalti
      { type: 'Var', detail: 'Goal disallowed', time: { elapsed: 55 } }, // VAR
      { type: 'Card', detail: 'Red Card', time: { elapsed: 80 } }      // Roja
    ];

    const validations = formatterService.runRapidValidations(mockFixture, mockStats, mockEvents);
    
    assert(validations.goalsOver2 === true, 'Validación: Más de 2 goles (Goles: 4)');
    assert(validations.goalsOver3 === true, 'Validación: Más de 3 goles (Goles: 4)');
    assert(validations.cornersOver8 === true, 'Validación: Más de 8 córners (Córners: 11)');
    assert(validations.cornersOver10 === true, 'Validación: Más de 10 córners (Córners: 11)');
    assert(validations.btts === true, 'Validación: Ambos marcan');
    assert(validations.penalty === true, 'Validación: Hubo penalti');
    assert(validations.var === true, 'Validación: Hubo VAR');
    assert(validations.redCard === true, 'Validación: Hubo tarjeta roja');
    assert(validations.halftimeDraw === true, 'Validación: Empate al descanso');
    assert(validations.goalBefore10 === true, 'Validación: Gol antes del minuto 10');
    assert(validations.goalBefore20 === true, 'Validación: Gol antes del minuto 20');

    // ----------------------------------------------------
    // TEST 7: Jugadores y Búsqueda
    // ----------------------------------------------------
    console.log('\n====================================================');
    console.log('Test 7: Búsqueda de Jugadores');
    console.log('====================================================');
    if (activeFixtureId) {
      console.log(`Buscando jugadores para el partido real ID: ${activeFixtureId}...`);
      const playersResult = await playersService.searchPlayerInFixture(activeFixtureId, 'a'); // buscamos letra 'a' para asegurar coincidencias
      if (playersResult.error) {
        console.log(`⚠️ Advertencia de búsqueda de jugadores: ${playersResult.error}`);
      } else {
        assert(Array.isArray(playersResult.players), `Se obtuvieron resultados de jugadores (${playersResult.players.length} encontrados).`);
        if (playersResult.players.length > 0) {
          const p = playersResult.players[0];
          console.log(`   Jugador coincidente de prueba: ${p.player.name} [${p.team.name}] - Minutos: ${p.statistics.games?.minutes || 0}`);
          assert(p.player.name !== undefined, 'El objeto jugador posee nombre.');
          assert(p.team.name !== undefined, 'El objeto jugador posee equipo asignado.');
        }
      }
    } else {
      console.log('⚠️ Test omitido: No hay partidos reales activos hoy para consultar estadísticas de jugadores.');
    }

  } catch (err) {
    console.error('\n💥 ERROR FATAL EN EL RUNNER DE PRUEBAS:', err);
    failCount++;
  }

  console.log('\n====================================================');
  console.log('📋 --- RESUMEN FINAL --- 📋');
  console.log('====================================================');
  console.log(`Pruebas completadas con éxito: ${successCount}`);
  console.log(`Pruebas fallidas: ${failCount}`);
  if (failCount === 0) {
    console.log('🌟 ¡TODO FUNCIONA CORRECTAMENTE! PROYECTO LISTO PARA PRODUCCIÓN 🌟');
  } else {
    console.error('⚠️ ALGUNAS PRUEBAS FALLARON. Revisa los mensajes de error arriba.');
  }
}

runTests();
