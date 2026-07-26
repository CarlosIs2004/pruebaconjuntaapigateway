import { useState, useEffect, useMemo } from "react"
import { usersApi, asignacionesApi, rolesApi, userRoleApi } from "@/lib/api"
import type { User, Asignacion, Role, UserRole } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { Trash2, Loader2, AlertTriangle, UserIcon, Search, X, Pencil, Eye, Plus, Check } from "lucide-react"

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [assignments, setAssignments] = useState<Asignacion[]>([])
  const [deleting, setDeleting] = useState<User | null>(null)
  const [deletingLoading, setDeletingLoading] = useState(false)

  // Edit state
  const [editando, setEditando] = useState<User | null>(null)
  const [editUsername, setEditUsername] = useState("")
  const [editPassword, setEditPassword] = useState("")
  const [editSaving, setEditSaving] = useState(false)
  const [viendo, setViendo] = useState<User | null>(null)
  const [viendoRoles, setVienRoles] = useState<UserRole[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [asignandoRol, setAsignandoRol] = useState<User | null>(null)
  const [selectedRoleId, setSelectedRoleId] = useState("")
  const [desasignandoRol, setDesasignandoRol] = useState<{ userId: string; roleId: string } | null>(null)

  const load = async () => {
    try {
      const [data, asigs, rls] = await Promise.all([
        usersApi.list(),
        asignacionesApi.list().catch(() => []),
        rolesApi.list().catch(() => []),
      ])
      setUsers(data || [])
      setAssignments(asigs || [])
      setRoles(rls || [])
    } catch {
      toast.error("Error al cargar usuarios")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const assignedUserIds = useMemo(() => {
    const ids = new Set<string>()
    for (const a of assignments) {
      if (a.active !== false) ids.add(a.userId)
    }
    return ids
  }, [assignments])

  const userAssignments = useMemo(() => {
    const map = new Map<string, { placa: string; fecha: string }[]>()
    for (const a of assignments) {
      if (a.active !== false) {
        const list = map.get(a.userId) || []
        list.push({
          placa: a.vehicle?.placa || a.vehicleId.slice(0, 8),
          fecha: a.fechaAsignacion || a.assignedAt || "",
        })
        map.set(a.userId, list)
      }
    }
    return map
  }, [assignments])

  const filtered = useMemo(() => {
    if (!search.trim()) return users
    const q = search.toLowerCase()
    return users.filter((u) => {
      const statusLabel = u.active ? "activo" : "inactivo"
      return (
        u.username.toLowerCase().includes(q) ||
        u.idPerson.toLowerCase().includes(q) ||
        statusLabel.includes(q) ||
        (u.lastLogin && new Date(u.lastLogin).toLocaleDateString("es-ES").includes(q)) ||
        new Date(u.createdAt).toLocaleDateString("es-ES").includes(q)
      )
    })
  }, [users, search])

  const confirmDelete = async () => {
    if (!deleting) return
    setDeletingLoading(true)
    try {
      await usersApi.hardDelete(deleting.idPerson)
      toast.success("Usuario eliminado")
      setDeleting(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al eliminar")
    } finally {
      setDeletingLoading(false)
    }
  }

  const handleEdit = async () => {
    if (!editando) return
    if (!editUsername.trim()) { toast.error("El usuario es requerido"); return }
    setEditSaving(true)
    try {
      const payload: Record<string, unknown> = { username: editUsername.trim() }
      if (editPassword.trim()) payload.password = editPassword.trim()
      await usersApi.update(editando.idPerson, payload)
      toast.success("Usuario actualizado")
      setEditando(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al actualizar")
    } finally {
      setEditSaving(false)
    }
  }

  const handleActivar = async (u: User) => {
    try {
      await usersApi.update(u.idPerson, { active: true } as Partial<User>)
      toast.success("Usuario activado")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al activar")
    }
  }

  const loadUserRoles = async (userId: string) => {
    try {
      const data = await userRoleApi.getUserRoles(userId)
      setVienRoles(data || [])
    } catch {
      setVienRoles([])
    }
  }

  const handleAsignarRol = async () => {
    if (!asignandoRol || !selectedRoleId) return
    try {
      await userRoleApi.assign(asignandoRol.idPerson, selectedRoleId)
      toast.success("Rol asignado")
      setAsignandoRol(null)
      setSelectedRoleId("")
      loadUserRoles(asignandoRol.idPerson)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al asignar")
    }
  }

  const handleDesasignarRol = async () => {
    if (!desasignandoRol) return
    try {
      await userRoleApi.remove(desasignandoRol.userId, desasignandoRol.roleId)
      toast.success("Rol removido")
      setDesasignandoRol(null)
      if (viendo) loadUserRoles(viendo.idPerson)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al remover")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Usuarios</h1>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por usuario, ID, estado..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 pr-8 h-9"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>ID Persona</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Último Login</TableHead>
                <TableHead>Creado</TableHead>
                <TableHead className="w-24">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Cargando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    {search ? (
                      <div className="flex flex-col items-center gap-1">
                        <Search className="h-8 w-8 text-muted-foreground/50" />
                        <p className="text-sm text-muted-foreground">No se encontraron usuarios</p>
                        <Button variant="link" size="sm" onClick={() => setSearch("")}>
                          Limpiar filtros
                        </Button>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Sin usuarios</span>
                    )}
                  </TableCell>
                </TableRow>
              ) : filtered.map((u) => (
                <TableRow key={u.idPerson} className="group">
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell className="font-mono text-xs">{u.idPerson}</TableCell>
                  <TableCell><Badge variant={u.active ? "default" : "secondary"}>{u.active ? "Activo" : "Inactivo"}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{u.lastLogin ? new Date(u.lastLogin).toLocaleString() : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => { setViendo(u); loadUserRoles(u.idPerson) }}
                        title="Ver detalle"
                        className="h-8 w-8 text-sky-500 hover:text-sky-500 hover:bg-sky-100 dark:hover:bg-sky-900/30"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => {
                          setEditando(u)
                          setEditUsername(u.username)
                          setEditPassword("")
                        }}
                        title="Editar"
                        className="h-8 w-8 text-amber-500 hover:text-amber-500 hover:bg-amber-100 dark:hover:bg-amber-900/30"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {u.active ? (
                        <Button
                          variant="ghost" size="icon"
                          onClick={() => setDeleting(u)}
                          title="Eliminar"
                          className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost" size="icon"
                          onClick={() => handleActivar(u)}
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
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5 text-amber-500" />
              Editar usuario
            </DialogTitle>
          </DialogHeader>
          {editando && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="text-sm"><span className="text-muted-foreground">ID:</span> <span className="font-mono text-xs">{editando.idPerson}</span></p>
                <p className="text-sm mt-1"><span className="text-muted-foreground">Estado:</span>{" "}
                  <Badge variant={editando.active ? "default" : "secondary"} className="ml-1">
                    {editando.active ? "Activo" : "Inactivo"}
                  </Badge>
                </p>
              </div>
              <div className="space-y-2">
                <Label>Usuario</Label>
                <Input value={editUsername} onChange={(e) => setEditUsername(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Nueva contraseña (dejar vacío para no cambiar)</Label>
                <Input type="password" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="Mín. 11 caracteres" />
              </div>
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
              Detalle del usuario
            </DialogTitle>
          </DialogHeader>
          {viendo && (
            <div className="space-y-3">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{viendo.username}</p>
                    <p className="text-xs text-muted-foreground font-mono">{viendo.idPerson}</p>
                  </div>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-y-2 text-sm">
                  <div><span className="text-muted-foreground">Estado:</span></div>
                  <div><Badge variant={viendo.active ? "default" : "secondary"}>{viendo.active ? "Activo" : "Inactivo"}</Badge></div>
                  <div><span className="text-muted-foreground">Último login:</span></div>
                  <div>{viendo.lastLogin ? new Date(viendo.lastLogin).toLocaleString() : "—"}</div>
                  <div><span className="text-muted-foreground">Creado:</span></div>
                  <div>{new Date(viendo.createdAt).toLocaleDateString("es-ES")}</div>
                  <div><span className="text-muted-foreground">Roles:</span></div>
                  <div className="flex flex-wrap gap-1">
                    {viendoRoles.length === 0 ? (
                      <span className="text-xs text-muted-foreground">Sin roles</span>
                    ) : (
                      viendoRoles.map((ur) => (
                        <Badge key={ur.idRole} variant="outline">{ur.role?.name || ur.idRole}</Badge>
                      ))
                    )}
                  </div>
                </div>

                <Separator className="my-3" />

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Gestionar roles</span>
                  <Button variant="outline" size="sm" onClick={() => { setAsignandoRol(viendo); setSelectedRoleId("") }}>
                    <Plus className="mr-1 h-3 w-3" /> Asignar
                  </Button>
                </div>
                {viendoRoles.map((ur) => (
                  <div key={ur.idRole} className="flex items-center justify-between text-sm bg-muted/30 rounded px-3 py-2">
                    <Badge variant="outline">{ur.role?.name || ur.idRole}</Badge>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setDesasignandoRol({ userId: ur.idUser, roleId: ur.idRole })}>
                      <X className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                ))}

              </div>
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setViendo(null)}>Cerrar</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Assign role dialog */}
      <Dialog open={!!asignandoRol} onOpenChange={(v) => { if (!v) { setAsignandoRol(null); setSelectedRoleId("") } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Asignar rol a {asignandoRol?.username}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Select 
              value={selectedRoleId} 
              onValueChange={(v) => v !== null && setSelectedRoleId(v)}
              items={roles.filter((r) => r.active && !viendoRoles.some((ur) => ur.idRole === r.id)).map((r) => ({ value: r.id, label: r.name }))}
            >
              <SelectTrigger><SelectValue placeholder="Seleccionar rol" /></SelectTrigger>
              <SelectContent>
                {roles.filter((r) => r.active && !viendoRoles.some((ur) => ur.idRole === r.id)).map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleAsignarRol} disabled={!selectedRoleId} className="w-full">
              Asignar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Unassign role confirmation */}
      <Dialog open={!!desasignandoRol} onOpenChange={(v) => { if (!v) setDesasignandoRol(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Remover rol
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            ¿Estás seguro de remover este rol del usuario?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDesasignandoRol(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleDesasignarRol}>Remover</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={!!deleting} onOpenChange={(v) => { if (!v) setDeleting(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Eliminar usuario
            </DialogTitle>
          </DialogHeader>

          {deleting && (() => {
            const isAssigned = assignedUserIds.has(deleting.idPerson)
            const asigs = userAssignments.get(deleting.idPerson) || []
            return (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{deleting.username}</p>
                    <p className="text-xs text-muted-foreground font-mono">{deleting.idPerson}</p>
                  </div>
                </div>
                <Separator />
                <div className="text-sm">
                  <span className="text-muted-foreground">Estado:</span>{" "}
                  <Badge variant={deleting.active ? "default" : "secondary"} className="ml-1">
                    {deleting.active ? "Activo" : "Inactivo"}
                  </Badge>
                </div>
                {deleting.lastLogin && (
                  <p className="text-xs text-muted-foreground">
                    Último login: {new Date(deleting.lastLogin).toLocaleString()}
                  </p>
                )}
              </div>

              {isAssigned ? (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-sm space-y-2">
                  <p className="font-medium flex items-center gap-2 text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4" />
                    Usuario con vehículos asignados
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Eliminá las siguientes asignaciones antes de eliminar este usuario:
                  </p>
                  <div className="space-y-1.5">
                    {asigs.map((a, i) => (
                      <div key={i} className="flex items-center justify-between text-xs bg-amber-100/50 dark:bg-amber-900/30 rounded px-2 py-1.5">
                        <span className="font-mono font-medium">{a.placa}</span>
                        {a.fecha && (
                          <span className="text-muted-foreground">
                            {new Date(a.fecha).toLocaleDateString("es-ES", {
                              day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                            })}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm">
                  <p className="font-medium flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Esta acción no se puede deshacer
                  </p>
                  <p className="text-muted-foreground text-xs mt-1">
                    El usuario será eliminado permanentemente junto con sus roles.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)} disabled={deletingLoading}>
                  Cancelar
                </Button>
                <Button variant="destructive" onClick={confirmDelete} disabled={deletingLoading || isAssigned}>
                  {deletingLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isAssigned ? "No se puede eliminar" : "Eliminar usuario"}
                </Button>
              </div>
            </div>
          )})()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
