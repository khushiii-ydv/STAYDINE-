import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { roomService } from '../../services/roomService.js';
import { getErrorMessage } from '../../services/api.js';
import { formatCurrency } from '../../utils/formatCurrency.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

export function RoomConfiguration() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    roomNumber: '',
    floor: 1,
    category: 'STANDARD',
    capacity: 2,
    nightlyTariff: '',
    description: '',
    isActive: true,
  });

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const data = await roomService.getRooms({ includeInactive: true });
      setRooms(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load rooms'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      roomNumber: '',
      floor: 1,
      category: 'STANDARD',
      capacity: 2,
      nightlyTariff: '',
      description: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (room) => {
    setEditing(room);
    setForm({
      roomNumber: room.roomNumber,
      floor: room.floor,
      category: room.category,
      capacity: room.capacity,
      nightlyTariff: String(Number(room.nightlyTariff)),
      description: room.description || '',
      isActive: room.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        roomNumber: form.roomNumber,
        floor: Number(form.floor),
        category: form.category,
        capacity: Number(form.capacity),
        nightlyTariff: Number(form.nightlyTariff),
        description: form.description || null,
        ...(editing ? { isActive: form.isActive } : {}),
      };
      if (editing) {
        await roomService.updateRoom(editing.id, payload);
        toast.success(`Room ${form.roomNumber} updated`);
      } else {
        await roomService.createRoom(payload);
        toast.success(`Room ${form.roomNumber} created`);
      }
      setModalOpen(false);
      loadRooms();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save room'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader label="Loading room configuration..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            to="/rooms"
            className="mt-1 flex h-9 w-9 items-center justify-center rounded-xl border border-beige-border bg-white text-espresso hover:bg-beige/60"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h2 className="font-display text-3xl text-espresso">Room Configuration</h2>
            <p className="mt-1 text-sm text-espresso-muted">
              Manage hotel rooms, floors, categories, capacities, and nightly tariffs.
            </p>
          </div>
        </div>
        <button type="button" onClick={openCreate} className="sd-btn-primary">
          <Plus className="h-4 w-4" />
          Add Room
        </button>
      </div>

      <div className="sd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
            <tr>
              <th className="px-5 py-3.5">Room</th>
              <th className="px-5 py-3.5">Floor</th>
              <th className="px-5 py-3.5">Category</th>
              <th className="px-5 py-3.5">Capacity</th>
              <th className="px-5 py-3.5 text-right">Nightly Tariff</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-beige-border/70">
            {rooms.map((room) => (
              <tr key={room.id} className={`hover:bg-ivory-soft ${!room.isActive ? 'opacity-60' : ''}`}>
                <td className="px-5 py-3.5 font-semibold text-espresso">{room.roomNumber}</td>
                <td className="px-5 py-3.5 text-espresso-muted">Floor {room.floor}</td>
                <td className="px-5 py-3.5 text-espresso">{room.category}</td>
                <td className="px-5 py-3.5 text-espresso">{room.capacity} guests</td>
                <td className="px-5 py-3.5 text-right font-semibold text-espresso">
                  {formatCurrency(room.nightlyTariff)}
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={room.status} />
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => openEdit(room)}
                    className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-espresso hover:bg-beige/60"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit Room ${editing.roomNumber}` : 'Add Hotel Room'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Room Number</label>
              <input
                type="text"
                required
                value={form.roomNumber}
                onChange={(e) => setForm((p) => ({ ...p, roomNumber: e.target.value }))}
                placeholder="e.g., 303"
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Floor</label>
              <input
                type="number"
                min={0}
                required
                value={form.floor}
                onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="sd-input"
              >
                <option value="STANDARD">Standard</option>
                <option value="DELUXE">Deluxe</option>
                <option value="SUITE">Suite</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Capacity</label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={form.capacity}
                onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Tariff (₹)</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={form.nightlyTariff}
                onChange={(e) => setForm((p) => ({ ...p, nightlyTariff: e.target.value }))}
                className="sd-input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="sd-input"
            />
          </div>
          {editing && (
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta focus:ring-terracotta"
              />
              Room is active for bookings
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Room'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default RoomConfiguration;
