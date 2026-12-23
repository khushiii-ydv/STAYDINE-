import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus, Eye, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { guestService } from '../../services/guestService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';

const ID_TYPES = [
  { value: 'AADHAAR', label: 'Aadhaar' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'DRIVING_LICENSE', label: 'Driving License' },
  { value: 'VOTER_ID', label: 'Voter ID' },
  { value: 'PAN_CARD', label: 'PAN Card' },
  { value: 'OTHER', label: 'Other' },
];

export function GuestList() {
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    idProofType: 'AADHAAR',
    idProofNumber: '',
    address: '',
  });

  const loadGuests = useCallback(async () => {
    setLoading(true);
    try {
      const { guests: data } = await guestService.getGuests({
        search: search.trim() || undefined,
        limit: 50,
      });
      setGuests(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load guests'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(loadGuests, 200);
    return () => clearTimeout(timer);
  }, [loadGuests]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await guestService.createGuest({
        ...form,
        email: form.email.trim() || null,
        address: form.address.trim() || null,
      });
      toast.success(`Guest "${form.fullName}" registered`);
      setModalOpen(false);
      setForm({
        fullName: '',
        phone: '',
        email: '',
        idProofType: 'AADHAAR',
        idProofNumber: '',
        address: '',
      });
      loadGuests();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not register guest'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-3xl text-espresso">Guest Directory</h2>
          <p className="mt-1 text-sm text-espresso-muted">
            Register guests, search profiles, and review booking history. ID numbers are masked in
            list views for privacy.
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="sd-btn-primary">
          <UserPlus className="h-4 w-4" />
          Register Guest
        </button>
      </div>

      <div className="sd-panel p-3.5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-light" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, or email..."
            className="sd-input pl-9"
          />
        </div>
      </div>

      <div className="sd-card overflow-x-auto">
        {loading ? (
          <Loader label="Loading guest directory..." />
        ) : guests.length === 0 ? (
          <div className="p-10 text-center text-sm text-espresso-muted">
            No guests found. Register a guest to begin creating bookings.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-5 py-3.5">Guest Name</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">ID Proof</th>
                <th className="px-5 py-3.5 text-center">Bookings / Stays</th>
                <th className="px-5 py-3.5">Registered</th>
                <th className="px-5 py-3.5 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {guests.map((guest) => (
                <tr key={guest.id} className="hover:bg-ivory-soft">
                  <td className="px-5 py-3.5 font-semibold text-espresso">{guest.fullName}</td>
                  <td className="px-5 py-3.5 text-xs">
                    <p className="font-medium text-espresso">{guest.phone}</p>
                    <p className="text-espresso-muted">{guest.email || '—'}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    <span className="inline-flex items-center gap-1">
                      <Shield className="h-3.5 w-3.5 text-sage" />
                      {guest.idProofType.replace('_', ' ')} · {guest.idProofMasked}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-center text-xs text-espresso-muted">
                    {guest._count?.bookings ?? 0} / {guest._count?.stays ?? 0}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-espresso-muted">
                    {formatDate(guest.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      to={`/guests/${guest.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title="Register New Guest"
        size="md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Phone Number</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">
              Email (Optional)
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">ID Proof Type</label>
              <select
                value={form.idProofType}
                onChange={(e) => setForm((p) => ({ ...p, idProofType: e.target.value }))}
                className="sd-input"
              >
                {ID_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                ID Proof Number
              </label>
              <input
                type="text"
                required
                value={form.idProofNumber}
                onChange={(e) => setForm((p) => ({ ...p, idProofNumber: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">
              Address (Optional)
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Registering...' : 'Register Guest'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default GuestList;
