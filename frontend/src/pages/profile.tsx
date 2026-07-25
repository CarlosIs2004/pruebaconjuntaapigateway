import { useState } from "react"
import { useAuth } from "@/providers/auth-provider"
import { personsApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { Loader2, Save, User } from "lucide-react"

export default function ProfilePage() {
  const { profile } = useAuth()
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    firstName: profile?.firstName || "",
    lastName: profile?.lastName || "",
    middleName: profile?.middleName || "",
    dni: profile?.dni || "",
    email: profile?.email || "",
    phone: profile?.phone || "",
    nationality: profile?.nationality || "",
    address: profile?.address || "",
  })

  const set = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSave = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error("Nombre y apellido son requeridos")
      return
    }
    setSaving(true)
    try {
      await personsApi.updateMe(form)
      toast.success("Perfil actualizado")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al actualizar")
    } finally {
      setSaving(false)
    }
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mi Perfil</h1>
        <p className="text-sm text-muted-foreground">Gestioná tus datos personales</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4" />
            Datos personales
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nombre *</Label>
              <Input value={form.firstName} onChange={(e) => set("firstName", e.target.value)} maxLength={30} />
            </div>
            <div className="space-y-2">
              <Label>Apellido *</Label>
              <Input value={form.lastName} onChange={(e) => set("lastName", e.target.value)} maxLength={30} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Segundo nombre</Label>
            <Input value={form.middleName} onChange={(e) => set("middleName", e.target.value)} maxLength={30} />
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Cédula</Label>
              <Input value={form.dni} disabled className="opacity-60" />
            </div>
            <div className="space-y-2">
              <Label>Teléfono</Label>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} maxLength={15} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Email</Label>
            <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={50} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nacionalidad</Label>
              <Input value={form.nationality} onChange={(e) => set("nationality", e.target.value)} maxLength={30} />
            </div>
            <div className="space-y-2">
              <Label>Dirección</Label>
              <Input value={form.address} onChange={(e) => set("address", e.target.value)} />
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Save className="mr-2 h-4 w-4" />
              Guardar cambios
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
