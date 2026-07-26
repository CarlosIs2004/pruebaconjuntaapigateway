import { useState, useEffect, useMemo } from "react"
import { personsApi, rolesApi, userRoleApi } from "@/lib/api"
import { useAuth } from "@/providers/auth-provider"
import type { Person, Role } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Plus, Loader2, Pencil, Trash2, AlertTriangle, Eye, UserIcon, Check } from "lucide-react"

const getRoleBadgeColor = (roleName: string) => {
  switch (roleName.toLowerCase()) {
    case "admin":
      return "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800"
    case "root":
      return "bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800"
    case "recaudador":
      return "bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800"
    case "cliente":
      return "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800"
    default:
      return "bg-muted text-muted-foreground border-border"
  }
}

export default function PersonsPage() {
  const { roles: userRoles, hasRole } = useAuth()
  const isRecaudador = userRoles.includes("recaudador") && !hasRole("admin") && !userRoles.includes("root")

  const [persons, setPersons] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [roles, setRoles] = useState<Role[]>([])
  const [selectedRoleId, setSelectedRoleId] = useState("")
  const [personRoles, setPersonRoles] = useState<Record<string, { idRole: string; name: string }[]>>({})

  // Edit state
  const [editando, setEditando] = useState<Person | null>(null)
  const [editForm, setEditForm] = useState({
    firstName: "", lastName: "", middleName: "", dni: "", email: "", phone: "", nationality: "", address: "",
  })
  const [editRoleId, setEditRoleId] = useState("")
  const [editSaving, setEditSaving] = useState(false)

  // Delete state
  const [eliminando, setEliminando] = useState<Person | null>(null)
  const [eliminandoLoading, setEliminandoLoading] = useState(false)

  // Hard delete state
  const [eliminandoHard, setEliminandoHard] = useState<Person | null>(null)
  const [eliminandoHardLoading, setEliminandoHardLoading] = useState(false)

  // View state
  const [viendo, setViendo] = useState<Person | null>(null)

  const load = async () => {
    try {
      const [data, rls] = await Promise.all([
        personsApi.list(),
        rolesApi.list().catch(() => []),
      ])
      setPersons(data || [])
      setRoles(rls || [])

      if (data && data.length > 0) {
        const rolesMap: Record<string, { idRole: string; name: string }[]> = {}
        await Promise.allSettled(
          data.map(async (p) => {
            try {
              const userRoles = await userRoleApi.getUserRoles(p.id)
              if (Array.isArray(userRoles)) {
                rolesMap[p.id] = userRoles
                  .filter((ur) => ur.role)
                  .map((ur) => ({ idRole: ur.idRole, name: ur.role!.name }))
              }
            } catch {}
          })
        )
        setPersonRoles(rolesMap)
      }
    } catch {
      toast.error("Error al cargar personas")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const data = Object.fromEntries(formData) as Record<string, string>
    if (!data.middleName) delete data.middleName

    setSaving(true)
    try {
      const person = await personsApi.create(data as unknown as Partial<Person & { password?: string }>)
      let roleToAssign = selectedRoleId
      if (isRecaudador) {
        const clienteRole = roles.find((r) => r.name.toLowerCase() === "cliente")
        if (clienteRole) roleToAssign = clienteRole.id
      }
      if (roleToAssign && person?.id) {
        await userRoleApi.assign(person.id, roleToAssign)
      }
      toast.success("Persona creada")
      setOpen(false)
      setSelectedRoleId("")
      load()
    } catch {
      toast.error("Error al guardar")
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (p: Person) => {
    setEditForm({
      firstName: p.firstName || "",
      lastName: p.lastName || "",
      middleName: p.middleName || "",
      dni: p.dni || "",
      email: p.email || "",
      phone: p.phone || "",
      nationality: p.nationality || "",
      address: p.address || "",
    })
    setEditRoleId("")
    setEditando(p)
  }

  const handleEdit = async () => {
    if (!editando) return
    if (!editForm.firstName.trim() || !editForm.lastName.trim()) {
      toast.error("Nombre y apellido son requeridos")
      return
    }
    setEditSaving(true)
    try {
      await personsApi.update(editando.id, editForm)
      if (editRoleId) {
        await userRoleApi.assign(editando.id, editRoleId).catch(() => {})
      }
      toast.success("Persona actualizada")
      setEditando(null)
      setEditRoleId("")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al actualizar")
    } finally {
      setEditSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!eliminando) return
    setEliminandoLoading(true)
    try {
      await personsApi.delete(eliminando.id)
      toast.success("Persona desactivada")
      setEliminando(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al desactivar")
    } finally {
      setEliminandoLoading(false)
    }
  }

  const handleActivar = async (p: Person) => {
    try {
      await personsApi.update(p.id, { active: true })
      toast.success("Persona activada")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al activar")
    }
  }

  const handleDeleteHard = async () => {
    if (!eliminandoHard) return
    setEliminandoHardLoading(true)
    try {
      await personsApi.hardDelete(eliminandoHard.id)
      toast.success("Persona eliminada permanentemente")
      setEliminandoHard(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al eliminar")
    } finally {
      setEliminandoHardLoading(false)
    }
  }

  const displayedPersons = useMemo(() => {
    if (!isRecaudador) return persons
    return persons.filter((p: Person) => {
      const pRoles = personRoles[p.id] || []
      return pRoles.length === 0 || pRoles.some((r) => r.name.toLowerCase() === "cliente")
    })
  }, [persons, personRoles, isRecaudador])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Personas</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button><Plus className="mr-2 h-4 w-4" /> Nueva Persona</Button>} />
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Nueva Persona (con usuario)</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">Nombre * (máx. 30)</Label>
                  <Input id="firstName" name="firstName" maxLength={30} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Apellido * (máx. 30)</Label>
                  <Input id="lastName" name="lastName" maxLength={30} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="middleName">Segundo nombre (máx. 30)</Label>
                <Input id="middleName" name="middleName" maxLength={30} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="dni">Cédula (10 dígitos) *</Label>
                  <Input id="dni" name="dni" minLength={10} maxLength={10} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Teléfono * (máx. 15)</Label>
                  <Input id="phone" name="phone" maxLength={15} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email * (máx. 50)</Label>
                <Input id="email" name="email" type="email" maxLength={50} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="nationality">Nacionalidad (máx. 30)</Label>
                  <Input id="nationality" name="nationality" maxLength={30} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Dirección</Label>
                  <Input id="address" name="address" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Usuario (4-15 carac.) *</Label>
                  <Input id="username" name="username" minLength={4} maxLength={15} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Contraseña (mín. 11) *</Label>
                  <Input id="password" name="password" type="password" minLength={11} maxLength={60} required />
                </div>
              </div>
              {!isRecaudador ? (
                <div className="space-y-2">
                  <Label>Rol (opcional)</Label>
                  <Select 
                    value={selectedRoleId} 
                    onValueChange={(v) => v !== null && setSelectedRoleId(v)}
                    items={roles.filter((r) => r.active).map((r) => ({ value: r.id, label: r.name }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Sin rol" /></SelectTrigger>
                    <SelectContent>
                      {roles.filter((r) => r.active).map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Rol asignado</Label>
                  <Input value="Cliente (asignado automáticamente)" disabled className="bg-muted text-muted-foreground" />
                </div>
              )}
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Crear
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombres</TableHead>
                <TableHead>Cédula</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Rol(es)</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8">Cargando...</TableCell></TableRow>
              ) : displayedPersons.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Sin personas</TableCell></TableRow>
              ) : displayedPersons.map((p) => (
                <TableRow key={p.id} className="group">
                  <TableCell className="font-medium">{p.firstName} {p.lastName}</TableCell>
                  <TableCell>{p.dni}</TableCell>
                  <TableCell>{p.email}</TableCell>
                  <TableCell>{p.user?.username || "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {personRoles[p.id] && personRoles[p.id].length > 0 ? (
                        personRoles[p.id].map((r) => (
                          <Badge key={r.idRole} variant="outline" className={getRoleBadgeColor(r.name)}>
                            {r.name}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell><Badge variant={p.active ? "default" : "secondary"}>{p.active ? "Activo" : "Inactivo"}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => setViendo(p)}
                        title="Ver detalle"
                        className="h-8 w-8 text-sky-500 hover:text-sky-500 hover:bg-sky-100 dark:hover:bg-sky-900/30"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => openEdit(p)}
                        title="Editar"
                        className="h-8 w-8 text-amber-500 hover:text-amber-500 hover:bg-amber-100 dark:hover:bg-amber-900/30"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {p.active ? (
                        <>
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => setEliminando(p)}
                            title="Desactivar"
                            className="h-8 w-8 text-orange-500 hover:text-orange-500 hover:bg-orange-100 dark:hover:bg-orange-900/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => setEliminandoHard(p)}
                            title="Eliminar permanentemente"
                            className="h-8 w-8 text-red-600 hover:text-red-600 hover:bg-red-100 dark:hover:bg-red-900/30"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost" size="icon"
                          onClick={() => handleActivar(p)}
                          title="Activar"
                          className="h-8 w-8 text-green-500 hover:text-green-500 hover:bg-green-100 dark:hover:bg-green-900/30"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit dialog */}
      <Dialog open={!!editando} onOpenChange={(v) => { if (!v) setEditando(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-amber-500" />
              Editar persona
            </DialogTitle>
          </DialogHeader>
          {editando && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-sm"><span className="text-muted-foreground">ID:</span> <span className="font-mono text-xs">{editando.id}</span></p>
                <p className="text-sm mt-1"><span className="text-muted-foreground">Usuario:</span> {editando.user?.username || "—"}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nombre *</Label>
                  <Input value={editForm.firstName} onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))} maxLength={30} />
                </div>
                <div className="space-y-2">
                  <Label>Apellido *</Label>
                  <Input value={editForm.lastName} onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))} maxLength={30} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Segundo nombre</Label>
                <Input value={editForm.middleName} onChange={(e) => setEditForm((p) => ({ ...p, middleName: e.target.value }))} maxLength={30} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Cédula</Label>
                  <Input value={editForm.dni} onChange={(e) => setEditForm((p) => ({ ...p, dni: e.target.value }))} minLength={10} maxLength={10} />
                </div>
                <div className="space-y-2">
                  <Label>Teléfono</Label>
                  <Input value={editForm.phone} onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))} maxLength={15} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" value={editForm.email} onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))} maxLength={50} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nacionalidad</Label>
                  <Input value={editForm.nationality} onChange={(e) => setEditForm((p) => ({ ...p, nationality: e.target.value }))} maxLength={30} />
                </div>
                <div className="space-y-2">
                  <Label>Dirección</Label>
                  <Input value={editForm.address} onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Rol(es) asignados</Label>
                <div className="flex flex-wrap gap-1">
                  {personRoles[editando.id] && personRoles[editando.id].length > 0 ? (
                    personRoles[editando.id].map((r) => (
                      <Badge key={r.idRole} variant="outline" className={getRoleBadgeColor(r.name)}>
                        {r.name}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-muted-foreground text-xs">Sin roles asignados</span>
                  )}
                </div>
              </div>

              {!isRecaudador && (
                <div className="space-y-2">
                  <Label>Asignar rol adicional (opcional)</Label>
                  <Select 
                    value={editRoleId} 
                    onValueChange={(v) => v !== null && setEditRoleId(v)}
                    items={roles.filter((r) => r.active).map((r) => ({ value: r.id, label: r.name }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Sin cambios" /></SelectTrigger>
                    <SelectContent>
                      {roles.filter((r) => r.active).map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditando(null)} disabled={editSaving}>Cancelar</Button>
                <Button onClick={handleEdit} disabled={editSaving}>
                  {editSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* View dialog */}
      <Dialog open={!!viendo} onOpenChange={(v) => { if (!v) setViendo(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-sky-500" />
              Detalle de persona
            </DialogTitle>
          </DialogHeader>
          {viendo && (
            <div className="space-y-3">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{viendo.firstName} {viendo.middleName ? viendo.middleName + " " : ""}{viendo.lastName}</p>
                    <p className="text-xs text-muted-foreground font-mono">{viendo.id}</p>
                  </div>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-y-2 text-sm">
                  <div><span className="text-muted-foreground">Cédula:</span></div>
                  <div className="font-mono">{viendo.dni || "—"}</div>
                  <div><span className="text-muted-foreground">Email:</span></div>
                  <div>{viendo.email || "—"}</div>
                  <div><span className="text-muted-foreground">Teléfono:</span></div>
                  <div>{viendo.phone || "—"}</div>
                  <div><span className="text-muted-foreground">Nacionalidad:</span></div>
                  <div>{viendo.nationality || "—"}</div>
                  <div><span className="text-muted-foreground">Dirección:</span></div>
                  <div>{viendo.address || "—"}</div>
                  <div><span className="text-muted-foreground">Usuario:</span></div>
                  <div>{viendo.user?.username || "—"}</div>
                  <div><span className="text-muted-foreground">Rol(es):</span></div>
                  <div>
                    <div className="flex flex-wrap gap-1">
                      {personRoles[viendo.id] && personRoles[viendo.id].length > 0 ? (
                        personRoles[viendo.id].map((r) => (
                          <Badge key={r.idRole} variant="outline" className={getRoleBadgeColor(r.name)}>
                            {r.name}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </div>
                  </div>
                  <div><span className="text-muted-foreground">Estado:</span></div>
                  <div><Badge variant={viendo.active ? "default" : "secondary"}>{viendo.active ? "Activo" : "Inactivo"}</Badge></div>
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setViendo(null)}>Cerrar</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={!!eliminando} onOpenChange={(v) => { if (!v) setEliminando(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Desactivar persona
            </DialogTitle>
          </DialogHeader>
          {eliminando && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="font-medium">{eliminando.firstName} {eliminando.lastName}</p>
                <p className="text-sm text-muted-foreground">{eliminando.email}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                La persona será desactivada pero no eliminada permanentemente.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEliminando(null)} disabled={eliminandoLoading}>Cancelar</Button>
                <Button variant="destructive" onClick={handleDelete} disabled={eliminandoLoading}>
                  {eliminandoLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Desactivar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Hard delete dialog */}
      <Dialog open={!!eliminandoHard} onOpenChange={(v) => { if (!v) setEliminandoHard(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Eliminar permanentemente
            </DialogTitle>
          </DialogHeader>
          {eliminandoHard && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="font-medium">{eliminandoHard.firstName} {eliminandoHard.lastName}</p>
                <p className="text-sm text-muted-foreground">{eliminandoHard.email}</p>
              </div>
              <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm">
                <p className="font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Esta acción no se puede deshacer
                </p>
                <p className="text-muted-foreground text-xs mt-1">
                  La persona, su usuario y sus roles serán eliminados permanentemente.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEliminandoHard(null)} disabled={eliminandoHardLoading}>Cancelar</Button>
                <Button variant="destructive" onClick={handleDeleteHard} disabled={eliminandoHardLoading}>
                  {eliminandoHardLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Eliminar permanentemente
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
