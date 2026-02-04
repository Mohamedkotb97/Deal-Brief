import { useState, useEffect } from 'react';

const SUPABASE_URL = 'https://jwrrdtkamszixpoyndah.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp3cnJkdGthbXN6aXhwb3luZGFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5OTg2NzEsImV4cCI6MjA4NTU3NDY3MX0.e7mv2sgn01ayOCWHie5mydNHS9KR4-6M-6TWdb_l2pA';

interface Deal {
  id: string;
  raw_text: string;
  extracted_data: {
    brief: string[];
    entities: {
      founders: string[];
      company: string;
      sector: string;
      geography: string;
      stage: string;
      round_size: string;
      notable_metrics: string[];
    };
    tags: string[];
  } | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  last_error: string | null;
  content_hash: string;
  created_at: string;
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  processing: 'bg-blue-100 text-blue-800',
  completed: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
};

async function fetchDeals(): Promise<Deal[]> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/process-deal`, {
    headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}`, apikey: SUPABASE_ANON_KEY },
  });
  const data = await res.json();
  return data.data || [];
}

async function fetchDeal(id: string): Promise<Deal | null> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/process-deal/${id}`, {
    headers: { Authorization: `Bearer ${SUPABASE_ANON_KEY}`, apikey: SUPABASE_ANON_KEY },
  });
  const data = await res.json();
  return data.data || null;
}

async function createDeal(rawText: string): Promise<Deal> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/process-deal`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw_text: rawText }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.data;
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`px-2 py-1 rounded text-xs font-medium ${statusColors[status] || 'bg-gray-100'}`}>
      {status}
    </span>
  );
}

function DealList({ deals, onSelect, selectedId }: { deals: Deal[]; onSelect: (id: string) => void; selectedId: string | null }) {
  return (
    <div className="space-y-2">
      {deals.map((deal) => (
        <div
          key={deal.id}
          onClick={() => onSelect(deal.id)}
          className={`p-4 border rounded cursor-pointer hover:bg-gray-50 ${selectedId === deal.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
        >
          <div className="flex justify-between items-start mb-2">
            <span className="font-medium text-gray-900 truncate">
              {deal.extracted_data?.entities?.company || 'Processing...'}
            </span>
            <StatusBadge status={deal.status} />
          </div>
          <p className="text-sm text-gray-600 line-clamp-2">{deal.raw_text}</p>
          <div className="mt-2 flex gap-2">
            {deal.extracted_data?.tags?.map((tag) => (
              <span key={tag} className="text-xs bg-gray-100 px-2 py-0.5 rounded">{tag}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function DealDetail({ deal }: { deal: Deal }) {
  const { extracted_data, raw_text, status, last_error } = deal;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-bold">{extracted_data?.entities?.company || 'Deal Details'}</h2>
        <StatusBadge status={status} />
      </div>

      {last_error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded">
          <p className="text-red-700 text-sm">{last_error}</p>
        </div>
      )}

      {extracted_data && (
        <>
          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Investment Brief</h3>
            <ul className="list-disc list-inside space-y-1 text-sm text-gray-600">
              {extracted_data.brief.map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Entities</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-gray-500">Founders:</span> {extracted_data.entities.founders?.join(', ')}</div>
              <div><span className="text-gray-500">Company:</span> {extracted_data.entities.company}</div>
              <div><span className="text-gray-500">Sector:</span> {extracted_data.entities.sector}</div>
              <div><span className="text-gray-500">Geography:</span> {extracted_data.entities.geography}</div>
              <div><span className="text-gray-500">Stage:</span> {extracted_data.entities.stage}</div>
              <div><span className="text-gray-500">Round Size:</span> {extracted_data.entities.round_size}</div>
              <div className="col-span-2"><span className="text-gray-500">Notable Metrics:</span> {extracted_data.entities.notable_metrics?.join(', ')}</div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700 mb-2">Tags</h3>
            <div className="flex gap-2">
              {extracted_data.tags.map((tag) => (
                <span key={tag} className="bg-blue-100 text-blue-800 px-3 py-1 rounded text-sm">{tag}</span>
              ))}
            </div>
          </div>
        </>
      )}

      <div>
        <h3 className="font-semibold text-gray-700 mb-2">Raw Text</h3>
        <div className="bg-gray-50 p-4 rounded text-sm text-gray-600 whitespace-pre-wrap">{raw_text}</div>
      </div>
    </div>
  );
}

export default function App() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [newDealText, setNewDealText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDeals();
  }, []);

  async function loadDeals() {
    setLoading(true);
    try {
      const data = await fetchDeals();
      setDeals(data);
      if (data.length > 0 && !selectedDeal) {
        const full = await fetchDeal(data[0].id);
        setSelectedDeal(full);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load deals');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectDeal(id: string) {
    const deal = await fetchDeal(id);
    setSelectedDeal(deal);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newDealText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const deal = await createDeal(newDealText);
      setDeals((prev) => [deal, ...prev.slice(0, 9)]);
      setSelectedDeal(deal);
      setNewDealText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create deal');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white border-b px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-900">Deal Brief Pipeline</h1>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        {error && (
          <div className="bg-red-50 border border-red-200 p-4 rounded mb-4">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mb-6">
          <textarea
            value={newDealText}
            onChange={(e) => setNewDealText(e.target.value)}
            placeholder="Paste deal information here..."
            className="w-full p-4 border rounded-lg resize-none h-32"
            maxLength={50000}
          />
          <div className="flex justify-between items-center mt-2">
            <span className="text-sm text-gray-500">{newDealText.length} / 50,000 characters</span>
            <button
              type="submit"
              disabled={loading || !newDealText.trim()}
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Process Deal'}
            </button>
          </div>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <h2 className="font-semibold text-gray-700 mb-3">Recent Deals (10)</h2>
            {loading && deals.length === 0 ? (
              <p className="text-gray-500">Loading...</p>
            ) : (
              <DealList deals={deals} onSelect={handleSelectDeal} selectedId={selectedDeal?.id || null} />
            )}
          </div>
          <div className="lg:col-span-2 bg-white p-6 rounded-lg border">
            {selectedDeal ? <DealDetail deal={selectedDeal} /> : <p className="text-gray-500">Select a deal to view details</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
