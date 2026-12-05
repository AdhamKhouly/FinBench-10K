// WF-C · Start Judge Timer — latency is measured around the single Vertex AI call.
return $input.all().map(item => ({ json: { ...item.json, started_at_ms: Date.now() }, pairedItem: item.pairedItem }));
