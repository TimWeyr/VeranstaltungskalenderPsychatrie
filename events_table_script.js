// Globale Variable für Event-Daten
let eventsData = [];
let loadedMonths = new Set(); // Track welche Monate bereits geladen wurden
let monthCache = {}; // Cache für geladene Monatsdaten

// Funktion zum Ermitteln aller zukünftigen Monate (bis 6 Monate in die Zukunft)
function getFutureMonths() {
    const today = new Date();
    const currentMonth = today.getFullYear() + '_' + String(today.getMonth() + 1).padStart(2, '0');
    
    const futureMonths = [];
    const tempDate = new Date(today);
    
    // Starte mit dem aktuellen Monat
    tempDate.setDate(1); // Erster Tag des Monats
    
    // Lade aktuelle + nächste 6 Monate (reduziert von 12, um weniger 404s zu haben)
    for (let i = 0; i < 7; i++) {
        const year = tempDate.getFullYear();
        const month = String(tempDate.getMonth() + 1).padStart(2, '0');
        const monthKey = `${year}_${month}`;
        futureMonths.push(monthKey);
        
        // Nächster Monat
        tempDate.setMonth(tempDate.getMonth() + 1);
    }
    
    return futureMonths;
}

// Funktion zum Laden eines einzelnen Monats
async function loadMonthFile(monthKey) {
    // Wenn bereits im Cache, gib gecachte Daten zurück
    if (monthCache[monthKey]) {
        console.log(`📦 Monat ${monthKey} bereits geladen (gecacht) - ${monthCache[monthKey].length} Events`);
        return monthCache[monthKey];
    }
    
    try {
        const response = await fetch(`data/events_data_${monthKey}.json`);
        if (response.ok) {
            const events = await response.json();
            monthCache[monthKey] = events; // Cache die Events
            loadedMonths.add(monthKey);
            console.log(`✅ Monat ${monthKey} geladen: ${events.length} Events`);
            return events;
        } else {
            // Datei existiert nicht - cache als leer
            monthCache[monthKey] = [];
            console.log(`⚠️ Monat ${monthKey} nicht gefunden (Status: ${response.status})`);
        }
    } catch (e) {
        // Bei Fehler - cache als leer
        monthCache[monthKey] = [];
        console.log(`❌ Fehler beim Laden von ${monthKey}:`, e.message);
    }
    
    return monthCache[monthKey] || [];
}

// Funktion zum Laden aller zukünftigen Monate
async function loadFutureMonths() {
    const futureMonths = getFutureMonths();
    console.log(`🔄 Lade ${futureMonths.length} zukünftige Monate:`, futureMonths.join(', '));
    const allEvents = [];
    
    // Lade alle zukünftigen Monate parallel
    const loadPromises = futureMonths.map(month => loadMonthFile(month));
    const monthEventArrays = await Promise.all(loadPromises);
    
    // Kombiniere alle Events
    monthEventArrays.forEach(events => {
        allEvents.push(...events);
    });
    
    console.log(`📊 Zukünftige Events gesamt: ${allEvents.length}`);
    return allEvents;
}

// Funktion zum Laden der JSON-Daten (optimiert: Zukunft + Permanent optional)
async function loadEventsData() {
    console.log('🚀 === LADE EVENT-DATEN ===');
    try {
        // Prüfe ob permanente Videos geladen werden sollen
        const loadPermanentCheckbox = document.getElementById('loadPermanent');
        const loadPermanent = loadPermanentCheckbox ? loadPermanentCheckbox.checked : true; // Default: true
        console.log(`⚙️ Permanente Videos: ${loadPermanent ? 'aktiviert' : 'deaktiviert'}`);
        
        // Lade permanente Events (YouTube + Lecture2Go - dauerhaft verfügbar)
        let permanentEvents = [];
        if (loadPermanent) {
            try {
                console.log('🔄 Lade permanente Events...');
                const permanentResponse = await fetch('data/events_data_permanent.json');
                if (permanentResponse.ok) {
                    permanentEvents = await permanentResponse.json();
                    console.log(`✅ Permanente Events geladen: ${permanentEvents.length} Events`);
                } else {
                    console.warn(`⚠️ Permanente Events nicht gefunden (Status: ${permanentResponse.status})`);
                }
            } catch (e) {
                console.warn('❌ Fehler beim Laden permanenter Events:', e);
            }
        }
        
        // Lade alle zukünftigen Monate automatisch
        const futureEvents = await loadFutureMonths();
        
        // Kombiniere Events (Zukunft + Permanent)
        eventsData = [...futureEvents, ...permanentEvents];
        
        console.log(`✅ GESAMT GELADEN: ${eventsData.length} Events (${futureEvents.length} zukünftig + ${permanentEvents.length} permanent)`);
        console.log(`📚 Geladene Monate:`, Array.from(loadedMonths).sort().join(', '));
        
        renderTable();
        return eventsData;
    } catch (error) {
        console.error('Fehler beim Laden der Event-Daten:', error);
        // Fallback: Versuche die alte Datei zu laden
        try {
            const response = await fetch('events_data.json');
            if (response.ok) {
                eventsData = await response.json();
                renderTable();
                return eventsData;
            }
        } catch (e) {
            console.error('Fallback-Laden fehlgeschlagen:', e);
        }
        return [];
    }
}

// Funktion zum Nachladen eines vergangenen Monats (Lazy Loading)
async function loadPastMonth(monthKey) {
    if (loadedMonths.has(monthKey)) {
        return; // Bereits geladen
    }
    
    const events = await loadMonthFile(monthKey);
    if (events.length > 0) {
        // Füge Events hinzu (sortiert nach Datum)
        eventsData.push(...events);
        eventsData.sort((a, b) => {
            const dateA = a.datum || '';
            const dateB = b.datum || '';
            return dateB.localeCompare(dateA); // Neueste zuerst
        });
        renderTable();
        console.log(`Vergangener Monat ${monthKey} nachgeladen: ${events.length} Events`);
    }
}

// Funktion zum Nachladen vergangener Monate basierend auf Datumsfilter
async function loadPastMonthsForDateRange(fromDate, toDate) {
    if (!fromDate || !toDate) return;
    
    const from = new Date(fromDate);
    const to = new Date(toDate);
    
    // Erstelle Liste aller Monate im Datumsbereich
    const monthsToLoad = [];
    const tempDate = new Date(from);
    tempDate.setDate(1); // Erster Tag des Monats
    
    while (tempDate <= to) {
        const year = tempDate.getFullYear();
        const month = String(tempDate.getMonth() + 1).padStart(2, '0');
        const monthKey = `${year}_${month}`;
        
        // Nur laden, wenn noch nicht geladen
        if (!loadedMonths.has(monthKey)) {
            monthsToLoad.push(monthKey);
        }
        
        // Nächster Monat
        tempDate.setMonth(tempDate.getMonth() + 1);
    }
    
    // Lade alle benötigten Monate parallel
    if (monthsToLoad.length > 0) {
        const loadPromises = monthsToLoad.map(month => loadMonthFile(month));
        const monthEventArrays = await Promise.all(loadPromises);
        
        // Kombiniere neue Events
        monthEventArrays.forEach((events, index) => {
            if (events.length > 0) {
                eventsData.push(...events);
            }
        });
        
        // Sortiere Events nach Datum
        eventsData.sort((a, b) => {
            const dateA = a.datum || '';
            const dateB = b.datum || '';
            return dateB.localeCompare(dateA); // Neueste zuerst
        });
        
        renderTable();
        const totalLoaded = monthEventArrays.reduce((sum, arr) => sum + arr.length, 0);
        console.log(`${totalLoaded} Events aus ${monthsToLoad.length} vergangenen Monaten nachgeladen`);
    }
}

// Funktion zum Rendern der Tabelle aus JSON-Daten
function renderTable() {
    console.log('🎨 === RENDERE TABELLE ===');
    const tbody = document.getElementById('eventsTableBody');
    if (!tbody) return;
    
    // Leere Tabelle
    tbody.innerHTML = '';
    
    // Prüfe ob permanente Videos geladen sind
    const loadPermanentCheckbox = document.getElementById('loadPermanent');
    const loadPermanent = loadPermanentCheckbox ? loadPermanentCheckbox.checked : true;
    console.log(`📊 Events in eventsData: ${eventsData.length}`);
    
    // Filtere Events nach Datum (Standard: zeige Zukunft + letzte 30 Tage, ODER permanente Videos wenn aktiviert)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thirtyDaysAgo = new Date(today);
    thirtyDaysAgo.setDate(today.getDate() - 30);
    
    // Wähle Events: Zukunft ODER letzte 30 Tage ODER permanente Videos
    const visibleEvents = eventsData.filter(event => {
        // Events ohne Datum immer zeigen
        if (!event.datum) return true;
        
        // Prüfe ob es ein permanentes Video ist (YouTube oder Lecture2Go)
        const isPermanent = loadPermanent && (
            (event.quelle || '').toLowerCase().includes('youtube') ||
            (event.quelle || '').toLowerCase().includes('lecture2go') ||
            (event.quelle || '').toLowerCase().includes('yt/') ||
            (event.url || '').toLowerCase().includes('youtube.com') ||
            (event.url || '').toLowerCase().includes('lecture2go')
        );
        
        // Zeige permanente Videos immer (wenn aktiviert)
        if (isPermanent) return true;
        
        // Zeige Events aus der Zukunft ODER der letzten 30 Tage
        const eventDate = new Date(event.datum + 'T00:00:00');
        return eventDate >= thirtyDaysAgo || eventDate >= today;
    });
    
    // Erstelle Zeilen für jedes sichtbare Event
    visibleEvents.forEach(event => {
        const row = document.createElement('tr');
        
        // Trunkiere URL auf 20 Zeichen für Anzeige
        let urlDisplay = event.url;
        if (urlDisplay && urlDisplay.length > 20) {
            urlDisplay = urlDisplay.substring(0, 20) + '...';
        }
        
        row.innerHTML = `
            <td>${escapeHtml(event.stichwort)}</td>
            <td>${escapeHtml(event.datum)}</td>
            <td>${escapeHtml(event.zeit)}</td>
            <td class="url"><a href="${escapeHtml(event.url)}" target="_blank" title="${escapeHtml(event.url)}">${escapeHtml(urlDisplay)}</a></td>
            <td class="titel">${escapeHtml(event.titel)}</td>
            <td>${escapeHtml(event.zeitzone)}</td>
            <td>${escapeHtml(event.sprache)}</td>
            <td>${escapeHtml(event.quelle)}</td>
            <td>${escapeHtml(event.dauer)}</td>
        `;
        
        tbody.appendChild(row);
    });
    
    console.log(`✅ ${visibleEvents.length} von ${eventsData.length} Events gerendert`);
    
    // Zeige Hinweis, wenn nicht alle Events geladen sind
    const totalLoadedMonths = loadedMonths.size;
    const futureMonths = getFutureMonths();
    if (eventsData.length > visibleEvents.length) {
        const infoRow = document.createElement('tr');
        infoRow.innerHTML = `
            <td colspan="9" style="text-align: center; padding: 20px; color: #666; font-style: italic;">
                Zeige ${visibleEvents.length} von ${eventsData.length} Events (Zukunft + permanente Videos + letzte 30 Tage).
                ${totalLoadedMonths} Monate geladen (${futureMonths.length} zukünftig).
            </td>
        `;
        tbody.appendChild(infoRow);
    }
    
    // Initialisiere Filter und andere Funktionen
    populateStichwortFilter();
    populateQuelleFilter();
    truncateUrls();
    normalizeLanguages();
    deriveStichwortFromTitle();
}

// Hilfsfunktion zum Escapen von HTML
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Funktion zum Konvertieren verschiedener Datumsformate in ein vergleichbares Format
function normalizeDate(dateString) {
    if (!dateString) return null;
    
    // Entferne führende/abschließende Leerzeichen
    dateString = dateString.trim();
    
    // Wenn bereits im Format YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
        return dateString;
    }
    
    // Wenn im Format "Nov 4, 2025" oder ähnlich
    try {
        const date = new Date(dateString);
        if (!isNaN(date.getTime())) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        }
    } catch (e) {
        // Konvertierung fehlgeschlagen
    }
    
    return null;
}

// Funktion zum Formatieren eines Datums als YYYY-MM-DD
function formatDateForInput(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Hauptfilterfunktion - kombiniert alle Filter
function applyFilters() {
    console.log('🔍 === FILTER ANWENDEN ===');
    const dateFromInput = document.getElementById('dateFrom');
    const dateToInput = document.getElementById('dateTo');
    const stichwortInput = document.getElementById('stichwortFilter');
    const spracheInput = document.getElementById('spracheFilter');
    const quelleInput = document.getElementById('quelleFilter');
    const dauerInput = document.getElementById('dauerFilter');
    const loadPermanentCheckbox = document.getElementById('loadPermanent');
    
    let dateFrom = dateFromInput.value;
    let dateTo = dateToInput.value;
    const stichwort = stichwortInput.value.trim();
    const sprache = spracheInput.value.trim();
    const quelle = quelleInput.value.trim();
    const dauer = dauerInput.value.trim();
    const loadPermanent = loadPermanentCheckbox ? loadPermanentCheckbox.checked : true;
    
    console.log(`📅 Filter: Von=${dateFrom || 'leer'}, Bis=${dateTo || 'leer'}, Stichwort=${stichwort || 'leer'}, Sprache=${sprache || 'leer'}, Quelle=${quelle || 'leer'}, Dauer=${dauer || 'leer'}`);
    
    // Wenn permanente Videos deaktiviert wurden, entferne sie aus eventsData
    if (!loadPermanent) {
        const permanentCount = eventsData.filter(e => {
            const quelle = (e.quelle || '').toLowerCase();
            const url = (e.url || '').toLowerCase();
            return url.includes('youtube') || url.includes('lecture2go') || quelle.includes('yt/') || quelle.includes('lecture2go');
        }).length;
        
        if (permanentCount > 0) {
            eventsData = eventsData.filter(e => {
                const quelle = (e.quelle || '').toLowerCase();
                const url = (e.url || '').toLowerCase();
                return !(url.includes('youtube') || url.includes('lecture2go') || quelle.includes('yt/') || quelle.includes('lecture2go'));
            });
            renderTable();
        }
    } else {
        // Wenn aktiviert, aber noch nicht geladen, lade sie
        const permanentCount = eventsData.filter(e => {
            const quelle = (e.quelle || '').toLowerCase();
            const url = (e.url || '').toLowerCase();
            return url.includes('youtube') || url.includes('lecture2go') || quelle.includes('yt/') || quelle.includes('lecture2go');
        }).length;
        
        if (permanentCount === 0) {
            loadEventsData().then(() => {
                applyFilters();
            });
            return;
        }
    }
    
    // Lade vergangene Monate wenn Datumsfilter außerhalb des geladenen Bereichs
    if (dateFrom && dateTo) {
        const fromDate = new Date(dateFrom + 'T00:00:00');
        const toDate = new Date(dateTo + 'T23:59:59');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const thirtyDaysAgo = new Date(today);
        thirtyDaysAgo.setDate(today.getDate() - 30);
        
        // Wenn Filter außerhalb der letzten 30 Tage, lade entsprechende Monate
        if (fromDate < thirtyDaysAgo || toDate < thirtyDaysAgo) {
            loadPastMonthsForDateRange(dateFrom, dateTo).then(() => {
                applyFilters(); // Wende Filter erneut an
            });
            return; // Warte auf das Laden
        }
    }
    
    // Wenn nur eines der Datumsfelder leer ist, verwende den anderen Wert für beide
    if (!dateFrom && dateTo) {
        dateFrom = dateTo;
        dateFromInput.value = dateFrom;
    }
    if (dateFrom && !dateTo) {
        dateTo = dateFrom;
        dateToInput.value = dateTo;
    }
    
    const table = document.getElementById('eventsTable');
    const rows = table.querySelectorAll('tbody tr');
    let visibleCount = 0;
    
    // Konvertiere Filter-Daten in Date-Objekte für Vergleich (falls vorhanden)
    let fromDate = null;
    let toDate = null;
    if (dateFrom && dateTo) {
        fromDate = new Date(dateFrom + 'T00:00:00');
        toDate = new Date(dateTo + 'T23:59:59');
    }
    
    rows.forEach(row => {
        let matches = true;
        
        // Filter nach Datum (Spalte 2)
        if (fromDate && toDate) {
            const dateCell = row.querySelector('td:nth-child(2)');
            if (dateCell) {
                const cellDateStr = normalizeDate(dateCell.textContent);
                if (cellDateStr) {
                    const cellDate = new Date(cellDateStr + 'T00:00:00');
                    if (!(cellDate >= fromDate && cellDate <= toDate)) {
                        matches = false;
                    }
                } else {
                    matches = false;
                }
            } else {
                matches = false;
            }
        }
        
        // Filter nach Stichwort (Spalte 1)
        if (matches && stichwort) {
            const stichwortCell = row.querySelector('td:nth-child(1)');
            if (stichwortCell) {
                const cellValue = stichwortCell.textContent.trim();
                if (cellValue !== stichwort) {
                    matches = false;
                }
            } else {
                matches = false;
            }
        }
        
        // Filter nach Sprache (Spalte 7)
        if (matches && sprache) {
            const spracheCell = row.querySelector('td:nth-child(7)');
            if (spracheCell) {
                const cellValue = spracheCell.textContent.trim();
                if (cellValue !== sprache) {
                    matches = false;
                }
            } else {
                matches = false;
            }
        }
        
        // Filter nach Quelle (Spalte 8)
        if (matches && quelle) {
            const quelleCell = row.querySelector('td:nth-child(8)');
            if (quelleCell) {
                const cellValue = quelleCell.textContent.trim();
                if (cellValue !== quelle) {
                    matches = false;
                }
            } else {
                matches = false;
            }
        }
        
        // Filter nach Dauer (Spalte 9)
        if (matches && dauer) {
            const dauerCell = row.querySelector('td:nth-child(9)');
            if (dauerCell) {
                const cellValue = dauerCell.textContent.trim().toLowerCase();
                const filterValue = dauer.toLowerCase();
                // Unterstütze Teilübereinstimmung für Dauer
                if (!cellValue.includes(filterValue)) {
                    matches = false;
                }
            } else {
                matches = false;
            }
        }
        
        if (matches) {
            row.classList.remove('hidden');
            visibleCount++;
        } else {
            row.classList.add('hidden');
        }
    });
    
    // Optional: Zeige eine Meldung, wenn keine Ergebnisse gefunden wurden
    if (visibleCount === 0) {
        console.log('Keine Events für die gewählten Filter gefunden.');
    }
}

// Filter zurücksetzen
function clearFilter() {
    const dateFromInput = document.getElementById('dateFrom');
    const dateToInput = document.getElementById('dateTo');
    const stichwortInput = document.getElementById('stichwortFilter');
    const spracheInput = document.getElementById('spracheFilter');
    const quelleInput = document.getElementById('quelleFilter');
    const dauerInput = document.getElementById('dauerFilter');
    const loadPermanentCheckbox = document.getElementById('loadPermanent');
    
    dateFromInput.value = '';
    dateToInput.value = '';
    stichwortInput.value = '';
    spracheInput.value = '';
    quelleInput.value = '';
    dauerInput.value = '';
    
    // Setze Checkbox auf Default (checked)
    if (loadPermanentCheckbox) {
        loadPermanentCheckbox.checked = true;
    }
    
    // Lade Daten neu (mit permanenten Videos)
    loadEventsData().then(() => {
        const table = document.getElementById('eventsTable');
        const rows = table.querySelectorAll('tbody tr');
        
        rows.forEach(row => {
            row.classList.remove('hidden');
        });
    });
}

// Sortierfunktion
let currentSortColumn = -1;
let currentSortDirection = 'asc';

function sortTable(columnIndex) {
    const table = document.getElementById('eventsTable');
    const tbody = table.querySelector('tbody');
    const allRows = Array.from(tbody.querySelectorAll('tr'));
    const visibleRows = allRows.filter(row => !row.classList.contains('hidden'));
    const hiddenRows = allRows.filter(row => row.classList.contains('hidden'));
    const headers = table.querySelectorAll('th');
    
    // Entferne Sortier-Indikatoren von allen Headern
    headers.forEach(header => {
        header.classList.remove('sort-asc', 'sort-desc');
    });
    
    // Bestimme Sortierrichtung
    if (currentSortColumn === columnIndex) {
        currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        currentSortColumn = columnIndex;
        currentSortDirection = 'asc';
    }
    
    // Setze Sortier-Indikator
    headers[columnIndex].classList.add(currentSortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
    
    // Sortiere nur die sichtbaren Zeilen
    visibleRows.sort((a, b) => {
        const aCell = a.querySelector(`td:nth-child(${columnIndex + 1})`);
        const bCell = b.querySelector(`td:nth-child(${columnIndex + 1})`);
        
        if (!aCell || !bCell) return 0;
        
        let aValue = aCell.textContent.trim();
        let bValue = bCell.textContent.trim();
        
        // Spezielle Behandlung für Datumsspalte (Spalte 2)
        if (columnIndex === 1) {
            const aDate = normalizeDate(aValue);
            const bDate = normalizeDate(bValue);
            if (aDate && bDate) {
                aValue = aDate;
                bValue = bDate;
            }
        }
        
        // Spezielle Behandlung für Zeit (Spalte 3)
        if (columnIndex === 2) {
            // Vergleiche Zeit im Format HH:MM:SS
            const aTime = aValue.split(':').map(Number);
            const bTime = bValue.split(':').map(Number);
            if (aTime.length === 3 && bTime.length === 3) {
                const aSeconds = aTime[0] * 3600 + aTime[1] * 60 + aTime[2];
                const bSeconds = bTime[0] * 3600 + bTime[1] * 60 + bTime[2];
                return currentSortDirection === 'asc' ? aSeconds - bSeconds : bSeconds - aSeconds;
            }
        }
        
        // Standard-Vergleich (String oder Datum)
        if (aValue < bValue) {
            return currentSortDirection === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
            return currentSortDirection === 'asc' ? 1 : -1;
        }
        return 0;
    });
    
    // Entferne alle Zeilen aus dem tbody
    allRows.forEach(row => tbody.removeChild(row));
    
    // Füge sortierte sichtbare Zeilen wieder hinzu
    visibleRows.forEach(row => tbody.appendChild(row));
    
    // Füge versteckte Zeilen am Ende wieder hinzu
    hiddenRows.forEach(row => tbody.appendChild(row));
}

// Funktion zum Befüllen des Stichwort-Dropdowns mit eindeutigen Werten aus eventsData
function populateStichwortFilter() {
    const stichwortSet = new Set();
    
    // Sammle alle eindeutigen Stichwort-Werte aus eventsData
    eventsData.forEach(event => {
        if (event.stichwort && event.stichwort.trim()) {
            stichwortSet.add(event.stichwort.trim());
        }
    });
    
    // Sortiere die Werte alphabetisch
    const sortedStichworte = Array.from(stichwortSet).sort();
    
    // Füge die Optionen zum Dropdown hinzu
    const stichwortFilter = document.getElementById('stichwortFilter');
    // Leere vorhandene Optionen (außer "Alle")
    while (stichwortFilter.children.length > 1) {
        stichwortFilter.removeChild(stichwortFilter.lastChild);
    }
    
    sortedStichworte.forEach(stichwort => {
        const option = document.createElement('option');
        option.value = stichwort;
        option.textContent = stichwort;
        stichwortFilter.appendChild(option);
    });
}

// Funktion zum Befüllen des Quelle-Dropdowns mit eindeutigen Werten aus eventsData
function populateQuelleFilter() {
    const quelleSet = new Set();
    
    // Sammle alle eindeutigen Quelle-Werte aus eventsData
    eventsData.forEach(event => {
        if (event.quelle && event.quelle.trim()) {
            quelleSet.add(event.quelle.trim());
        }
    });
    
    // Sortiere die Werte alphabetisch
    const sortedQuellen = Array.from(quelleSet).sort();
    
    // Füge die Optionen zum Dropdown hinzu
    const quelleFilter = document.getElementById('quelleFilter');
    // Leere vorhandene Optionen (außer "Alle")
    while (quelleFilter.children.length > 1) {
        quelleFilter.removeChild(quelleFilter.lastChild);
    }
    
    sortedQuellen.forEach(quelle => {
        const option = document.createElement('option');
        option.value = quelle;
        option.textContent = quelle;
        quelleFilter.appendChild(option);
    });
}

// Funktion zum Trunkieren von URLs auf 20 Zeichen
function truncateUrls() {
    const table = document.getElementById('eventsTable');
    const rows = table.querySelectorAll('tbody tr');
    
    rows.forEach(row => {
        const urlCell = row.querySelector('td:nth-child(4)');
        if (urlCell) {
            // Finde alle Links in der Zelle
            const links = urlCell.querySelectorAll('a');
            if (links.length > 0) {
                links.forEach(link => {
                    const originalUrl = link.href || link.textContent.trim();
                    const urlText = link.textContent.trim();
                    // Extrahiere URL aus Text falls href nicht verfügbar
                    let urlToTruncate = originalUrl;
                    if (!urlToTruncate || urlToTruncate.length === 0) {
                        urlToTruncate = urlText;
                    }
                    
                    if (urlToTruncate && urlToTruncate.length > 20) {
                        const truncated = urlToTruncate.substring(0, 20) + '...';
                        link.textContent = truncated;
                        // Behalte den vollständigen URL im href und als title
                        if (link.href && link.href !== urlToTruncate) {
                            // href ist bereits gesetzt
                        } else if (!link.href && urlToTruncate.startsWith('http')) {
                            link.href = urlToTruncate;
                        }
                        link.title = urlToTruncate;
                    }
                });
            } else {
                // Falls kein Link, aber Text vorhanden - entferne HTML-Tags und trunkiere
                const text = urlCell.textContent.trim();
                if (text && text.length > 20) {
                    urlCell.textContent = text.substring(0, 20) + '...';
                    urlCell.title = text;
                }
            }
        }
    });
}

// Funktion zum Normalisieren der Sprachen
function normalizeLanguages() {
    const table = document.getElementById('eventsTable');
    const rows = table.querySelectorAll('tbody tr');
    
    const languageMap = {
        'english': 'EN',
        'englisch': 'EN',
        'deutsch': 'DE',
        'german': 'DE'
    };
    
    rows.forEach(row => {
        const languageCell = row.querySelector('td:nth-child(7)');
        if (languageCell) {
            const currentLang = languageCell.textContent.trim();
            const normalized = currentLang.toUpperCase();
            
            // Normalisiere bekannte Varianten
            if (normalized === 'EN' || normalized === 'DE') {
                languageCell.textContent = normalized;
            } else {
                // Versuche über Mapping
                const lowerLang = currentLang.toLowerCase();
                if (languageMap[lowerLang]) {
                    languageCell.textContent = languageMap[lowerLang];
                } else if (lowerLang.includes('engl') || lowerLang === 'en') {
                    languageCell.textContent = 'EN';
                } else if (lowerLang.includes('deutsch') || lowerLang.includes('german') || lowerLang === 'de') {
                    languageCell.textContent = 'DE';
                } else {
                    // Falls unbekannt, behalte Original oder setze auf EN als Fallback
                    languageCell.textContent = normalized.length > 0 ? normalized : 'EN';
                }
            }
        }
    });
}

// Funktion zum Ableiten von Stichwörtern aus Titeln
function deriveStichwortFromTitle() {
    const table = document.getElementById('eventsTable');
    const rows = table.querySelectorAll('tbody tr');
    
    // Mapping von Schlüsselwörtern zu Stichwörtern
    const keywordMap = [
        // Psychiatrie / Psychotherapie
        { keywords: ['psychiatrisch', 'psychotherapeutisch', 'psychotherapie', 'psychiatrie', 'ptbs', 'trauma', 'suizid', 'depression', 'angststörung', 'zwangsstörung', 'bipolar', 'schizophrenie', 'personality disorder', 'mental health', 'behavioral health'], stichwort: 'Psychiatrie' },
        // Pädagogik / Bildung
        { keywords: ['pädagogik', 'pädagogisch', 'schüler', 'schule', 'bildung', 'lehrer', 'unterricht', 'klinikschule', 'ringvorlesung'], stichwort: 'Pädagogik' },
        // Verbraucher / Einkauf
        { keywords: ['einkauf', 'verbraucher', 'supermarkt', 'vorsorge', 'vollmacht', 'patientenverfügung', 'altersvorsorge', 'heizung', 'wärmepumpe', 'etf'], stichwort: 'Verbraucher' },
        // Bauwesen / Lehmbau
        { keywords: ['lehm', 'bau', 'lehmbau', 'konstruktion', 'sanierung', 'instandsetzung', 'stampflehm', 'lehmstein'], stichwort: 'Bauwesen' },
        // Tierschutz
        { keywords: ['tierschutz', 'versuchstier', 'tier', 'tiermedizin', 'alpaka', 'antikörper'], stichwort: 'Tierschutz' },
        // Diversität / Behinderung
        { keywords: ['diversität', 'behinderung', 'inklusion', 'barrierefrei', 'disability', 'neurodivergent'], stichwort: 'Diversität' },
        // Gaming / Sucht
        { keywords: ['gaming', 'spiel', 'icd-11', 'gaming disorder'], stichwort: 'Gaming Disorder' },
        // Neurobiologie / Neurologie
        { keywords: ['neurobiologie', 'neurologie', 'neuron', 'gehirn', 'brain', 'neuroscience', 'spinal', 'ganglia', 'basal'], stichwort: 'Neurobiologie' },
        // Ethik / Digital
        { keywords: ['ethik', 'ethics', 'digital', 'ai', 'artificial intelligence', 'ki', 'künstliche intelligenz'], stichwort: 'Ethik/Digital' },
        // Attachment / Bindung
        { keywords: ['attachment', 'bindung', 'emotion', 'connection'], stichwort: 'Psychotherapie' },
        // ASPD / Persönlichkeitsstörung
        { keywords: ['aspd', 'antisocial', 'personality disorder', 'persönlichkeitsstörung'], stichwort: 'Psychiatrie' }
    ];
    
    rows.forEach(row => {
        const stichwortCell = row.querySelector('td:nth-child(1)');
        const titelCell = row.querySelector('td:nth-child(5)');
        
        if (stichwortCell && titelCell) {
            const currentStichwort = stichwortCell.textContent.trim();
            const titel = titelCell.textContent.trim().toLowerCase();
            
            // Wenn Stichwort "Sucht" ist, versuche ein besseres Stichwort abzuleiten
            if (currentStichwort === 'Sucht') {
                let newStichwort = null;
                
                // Durchsuche alle Keyword-Mappings
                for (const mapping of keywordMap) {
                    for (const keyword of mapping.keywords) {
                        if (titel.includes(keyword.toLowerCase())) {
                            newStichwort = mapping.stichwort;
                            break;
                        }
                    }
                    if (newStichwort) break;
                }
                
                // Wenn kein passendes Stichwort gefunden wurde, verwende "Sucht" als Fallback
                if (newStichwort) {
                    stichwortCell.textContent = newStichwort;
                }
            }
        }
    });
}

// Event-Listener für Checkbox: Lade Daten neu wenn Checkbox geändert wird
document.addEventListener('DOMContentLoaded', function() {
    // Lade zuerst die Daten, dann rendere die Tabelle
    loadEventsData().then(() => {
        console.log('Event-Tabelle geladen:', eventsData.length, 'Events');
    });
    
    // Event-Listener für Checkbox: Lade Daten neu wenn geändert
    const loadPermanentCheckbox = document.getElementById('loadPermanent');
    if (loadPermanentCheckbox) {
        loadPermanentCheckbox.addEventListener('change', function() {
            loadEventsData().then(() => {
                console.log('Daten neu geladen:', eventsData.length, 'Events');
                // Wende Filter erneut an
                applyFilters();
            });
        });
    }
});

