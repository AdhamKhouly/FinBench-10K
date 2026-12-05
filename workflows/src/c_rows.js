// Re-emits rows for the sheet without internal (underscore) fields.
return $('__SOURCE__').all().map(i => ({ json: Object.fromEntries(Object.entries(i.json).filter(([k]) => !k.startsWith('_'))) }));
