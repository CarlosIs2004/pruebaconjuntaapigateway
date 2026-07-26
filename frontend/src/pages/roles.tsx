import { useState, useEffect } from "react"
import { rolesApi, userRoleApi, usersApi } from "@/lib/api"
import type { Role, User, UserRole } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { Plus, Pencil, Trash2, Loader2, Link2, Unlink, Users, AlertTriangle } from "lucide-react"

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [openRole, setOpenRole] = useState(false)
  const [openAssign, setOpenAssign] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const [saving, setSaving] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState("")
  const [selectedRoleId, setSelectedRoleId] = useState("")

  // Role users view state
  const [viendoRol, setViendoRol] = useState<Role | null>(null)
  const [usuariosRol, setUsuariosRol] = useState<UserRole[]>([])
  const [viendoLoading, setViendoLoading] = useState(false)
  const [desasignando, setDesasignando] = useState<{ userId: string; roleId: string } | null>(null)

  const load = async () => {
    try {
      const [r, u] = await Promise.all([rolesApi.list(), usersApi.list()])
      setRoles(r || [])
      setUsers(u || [])
    } catch {
      toast.error("Error al cargar datos")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleSubmitRole = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const data = Object.fromEntries(formData)
    setSaving(true)
    try {
      if (editing) {
        await rolesApi.update(editing.id, data as Partial<Role>)
        toast.success("Rol actualizado")
      } else {
        await rolesApi.create(data as Partial<Role>)
        toast.success("Rol creado")
      }
      setOpenRole(false)
      setEditing(null)
      load()
    } catch {
      toast.error("Error al guardar")
    } finally {
      setSaving(false)
    }
  }

  const loadRoleUsers = async (role: Role) => {
    setViendoRol(role)
    setViendoLoading(true)
    try {
      const data = await userRoleApi.getRoleUsers(role.id)
      setUsuariosRol(data || [])
    } catch {
      toast.error("Error al cargar usuarios del rol")
    } finally {
      setViendoLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar rol?")) return
    try {
      await rolesApi.delete(id)
      toast.success("Rol eliminado")
      load()
    } catch {
      toast.error("Error al eliminar")
    }
  }

  const handleAssign = async () => {
    if (!selectedUserId || !selectedRoleId) {
      toast.error("Selecciona usuario y rol")
      return
    }
    try {
      await userRoleApi.assign(selectedUserId, selectedRoleId)
      toast.success("Rol asignado")
      setOpenAssign(false)
      setSelectedUserId("")
      setSelectedRoleId("")
    } catch {
      toast.error("Error al asignar")
    }
  }

  const handleUnassign = async () => {
    if (!desasignando) return
    try {
      await userRoleApi.remove(desasignando.userId, desasignando.roleId)
      toast.success("Asignación removida")
      setDesasignando(null)
      if (viendoRol) loadRoleUsers(viendoRol)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al remover")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Roles</h1>
        <div className="flex gap-2">
          <Dialog open={openAssign} onOpenChange={setOpenAssign}>
            <DialogTrigger >
              <Button variant="outline"><Link2 className="mr-2 h-4 w-4" /> Asignar Rol</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Asignar Rol a Usuario</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Usuario</Label>
                  <Select 
                    value={selectedUserId} 
                    onValueChange={(v) => v !== null && setSelectedUserId(v)}
                    items={users.filter((u) => u.active).map((u) => ({ value: u.idPerson, label: u.username }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Seleccionar usuario" /></SelectTrigger>
                    <SelectContent>
                      {users.filter((u) => u.active).map((u) => (
                        <SelectItem key={u.idPerson} value={u.idPerson}>{u.username}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Rol</Label>
                  <Select 
                    value={selectedRoleId} 
                    onValueChange={(v) => v !== null && setSelectedRoleId(v)}
                    items={roles.filter((r) => r.active).map((r) => ({ value: r.id, label: r.name }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Seleccionar rol" /></SelectTrigger>
                    <SelectContent>
                      {roles.filter((r) => r.active).map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={handleAssign} className="w-full">Asignar</Button>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={openRole} onOpenChange={(v) => { setOpenRole(v); if (!v) setEditing(null) }}>
            <DialogTrigger >
              <Button><Plus className="mr-2 h-4 w-4" /> Nuevo Rol</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editing ? "Editar" : "Nuevo"} Rol</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmitRole} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nombre</Label>
                  <Input id="name" name="name" defaultValue={editing?.name || ""} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Descripción</Label>
                  <Input id="description" name="description" defaultValue={editing?.description || ""} />
                </div>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editing ? "Actualizar" : "Crear"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-24">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8">Cargando...</TableCell></TableRow>
              ) : roles.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Sin roles</TableCell></TableRow>
              ) : roles.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.name}</TableCell>
                  <TableCell>{r.description || "—"}</TableCell>
                  <TableCell><Badge variant={r.active ? "default" : "secondary"}>{r.active ? "Activo" : "Inactivo"}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => loadRoleUsers(r)} title="Ver usuarios">
                        <Users className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => { setEditing(r); setOpenRole(true) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(r.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* View role users dialog */}
      <Dialog open={!!viendoRol} onOpenChange={(v) => { if (!v) { setViendoRol(null); setUsuariosRol([]) } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-sky-500" />
              Usuarios con rol: {viendoRol?.name}
            </DialogTitle>
          </DialogHeader>
          {viendoLoading ? (
            <div className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></div>
          ) : usuariosRol.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground">No hay usuarios con este rol</p>
          ) : (
            <div className="space-y-2">
              {usuariosRol.map((ur) => (
                <div key={`${ur.idUser}-${ur.idRole}`} className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="font-medium">{ur.user?.username || ur.idUser}</p>
                    <p className="text-xs text-muted-foreground font-mono">{ur.idUser}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setDesasignando({ userId: ur.idUser, roleId: ur.idRole })} title="Remover rol">
                    <Unlink className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Unassign confirmation */}
      <Dialog open={!!desasignando} onOpenChange={(v) => { if (!v) setDesasignando(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Remover asignación
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            ¿Estás seguro de remover este rol del usuario? Puede reasignarlo después.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDesasignando(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleUnassign}>Remover</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
