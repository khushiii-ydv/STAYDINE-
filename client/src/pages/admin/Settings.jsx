import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Save, Percent, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { billingService } from '../../services/billingService.js';
import { getErrorMessage } from '../../services/api.js';
import { Loader } from '../../components/common/Loader.jsx';
import { Modal } from '../../components/common/Modal.jsx';

export function Settings() {
  const [taxes, setTaxes] = useState([]);
  const [settingsForm, setSettingsForm] = useState({
    business_name: '',
    business_address: '',
    business_phone: '',
    business_gstin: '',
    invoice_prefix: 'SD',
  });
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [taxModal, setTaxModal] = useState(false);
  const [editingTax, setEditingTax] = useState(null);
  const [taxForm, setTaxForm] = useState({
    name: '',
    rate: '',
    appliesTo: 'RESTAURANT',
    isDefault: false,
    isActive: true,
    description: '',
  });
  const [savingTax, setSavingTax] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [taxData, appData] = await Promise.all([
        billingService.getTaxes(),
        billingService.getAppSettings(),
      ]);
      setTaxes(taxData);
      setSettingsForm({
        business_name: appData.business_name || '',
        business_address: appData.business_address || '',
        business_phone: appData.business_phone || '',
        business_gstin: appData.business_gstin || '',
        invoice_prefix: appData.invoice_prefix || 'SD',
      });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to load settings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    setSavingSettings(true);
    try {
      await billingService.updateAppSettings(settingsForm);
      toast.success('Business settings updated');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update settings'));
    } finally {
      setSavingSettings(false);
    }
  };

  const openCreateTax = () => {
    setEditingTax(null);
    setTaxForm({
      name: '',
      rate: '',
      appliesTo: 'RESTAURANT',
      isDefault: false,
      isActive: true,
      description: '',
    });
    setTaxModal(true);
  };

  const openEditTax = (tax) => {
    setEditingTax(tax);
    setTaxForm({
      name: tax.name,
      rate: String(Number(tax.rate)),
      appliesTo: tax.appliesTo,
      isDefault: tax.isDefault,
      isActive: tax.isActive,
      description: tax.description || '',
    });
    setTaxModal(true);
  };

  const handleSaveTax = async (event) => {
    event.preventDefault();
    setSavingTax(true);
    try {
      const payload = {
        ...taxForm,
        rate: Number(taxForm.rate),
        description: taxForm.description || null,
      };
      if (editingTax) {
        await billingService.updateTax(editingTax.id, payload);
        toast.success(`Tax "${taxForm.name}" updated`);
      } else {
        await billingService.createTax(payload);
        toast.success(`Tax "${taxForm.name}" created`);
      }
      setTaxModal(false);
      loadAll();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save tax configuration'));
    } finally {
      setSavingTax(false);
    }
  };

  if (loading) return <Loader label="Loading settings..." />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-3xl text-espresso">System &amp; Tax Settings</h2>
        <p className="mt-1 text-sm text-espresso-muted">
          Configure business details displayed on PDF invoices and manage GST/tax rates used in
          restaurant and lodging billing.
        </p>
      </div>

      {/* Business Settings */}
      <form onSubmit={handleSaveSettings} className="sd-card p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-beige-border pb-3">
          <Building2 className="h-5 w-5 text-terracotta" />
          <h3 className="text-base font-semibold text-espresso">Business Profile &amp; Invoices</h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Business Name</label>
            <input
              type="text"
              required
              value={settingsForm.business_name}
              onChange={(e) => setSettingsForm((p) => ({ ...p, business_name: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Invoice Prefix</label>
            <input
              type="text"
              required
              maxLength={10}
              value={settingsForm.invoice_prefix}
              onChange={(e) => setSettingsForm((p) => ({ ...p, invoice_prefix: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Phone</label>
            <input
              type="text"
              value={settingsForm.business_phone}
              onChange={(e) => setSettingsForm((p) => ({ ...p, business_phone: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">GSTIN</label>
            <input
              type="text"
              value={settingsForm.business_gstin}
              onChange={(e) => setSettingsForm((p) => ({ ...p, business_gstin: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-espresso">Address</label>
            <input
              type="text"
              value={settingsForm.business_address}
              onChange={(e) => setSettingsForm((p) => ({ ...p, business_address: e.target.value }))}
              className="sd-input"
            />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" disabled={savingSettings} className="sd-btn-primary">
            <Save className="h-4 w-4" />
            {savingSettings ? 'Saving...' : 'Save Business Settings'}
          </button>
        </div>
      </form>

      {/* Tax Configurations */}
      <section className="sd-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-beige-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Percent className="h-5 w-5 text-terracotta" />
            <h3 className="text-base font-semibold text-espresso">GST / Tax Configurations</h3>
          </div>
          <button type="button" onClick={openCreateTax} className="sd-btn-primary py-2 text-xs">
            <Plus className="h-4 w-4" />
            Add Tax Rate
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-beige-border bg-beige/45 text-xs uppercase tracking-wider text-espresso-muted">
              <tr>
                <th className="px-6 py-3">Name</th>
                <th className="px-6 py-3">Scope</th>
                <th className="px-6 py-3 text-right">Rate</th>
                <th className="px-6 py-3">Default</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-beige-border/70">
              {taxes.map((tax) => (
                <tr key={tax.id} className="hover:bg-ivory-soft">
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-espresso">{tax.name}</p>
                    {tax.description && (
                      <p className="text-xs text-espresso-muted">{tax.description}</p>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-xs font-medium text-espresso-muted">
                    {tax.appliesTo}
                  </td>
                  <td className="px-6 py-3.5 text-right font-semibold text-espresso">
                    {Number(tax.rate)}%
                  </td>
                  <td className="px-6 py-3.5 text-xs">
                    {tax.isDefault ? (
                      <span className="rounded-full bg-sage-soft px-2.5 py-0.5 font-medium text-sage">
                        Default
                      </span>
                    ) : (
                      <span className="text-espresso-light">—</span>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-xs font-medium">
                    <span className={tax.isActive ? 'text-sage' : 'text-status-maintenance'}>
                      {tax.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEditTax(tax)}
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
      </section>

      <Modal
        open={taxModal}
        onClose={() => !savingTax && setTaxModal(false)}
        title={editingTax ? `Edit ${editingTax.name}` : 'Add Tax Configuration'}
        size="sm"
      >
        <form onSubmit={handleSaveTax} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Tax Name</label>
            <input
              type="text"
              required
              value={taxForm.name}
              onChange={(e) => setTaxForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Restaurant GST (5%)"
              className="sd-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Rate (%)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                required
                value={taxForm.rate}
                onChange={(e) => setTaxForm((p) => ({ ...p, rate: e.target.value }))}
                className="sd-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">Applies To</label>
              <select
                value={taxForm.appliesTo}
                onChange={(e) => setTaxForm((p) => ({ ...p, appliesTo: e.target.value }))}
                className="sd-input"
              >
                <option value="RESTAURANT">Restaurant</option>
                <option value="LODGING">Lodging</option>
                <option value="ALL">All</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-espresso">Description</label>
            <input
              type="text"
              value={taxForm.description}
              onChange={(e) => setTaxForm((p) => ({ ...p, description: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div className="flex gap-5">
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={taxForm.isDefault}
                onChange={(e) => setTaxForm((p) => ({ ...p, isDefault: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-terracotta focus:ring-terracotta"
              />
              Set as default
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={taxForm.isActive}
                onChange={(e) => setTaxForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-beige-border text-sage focus:ring-sage"
              />
              Active
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTaxModal(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingTax} className="sd-btn-primary">
              {savingTax ? 'Saving...' : editingTax ? 'Save Changes' : 'Create Tax'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default Settings;
