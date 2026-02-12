import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Alert
} from '@mui/material';

const roles = ['ADMIN', 'SUPERVISOR', 'AGENTE'];
const statuses = ['ACTIVE', 'INACTIVE'];

const UserFormModal = ({
  open,
  onClose,
  onSubmit,
  loading = false,
  user
}) => {
  const isEdit = Boolean(user?.id);

  const [form, setForm] = useState({
    name: '',
    email: '',
    username: '',
    role: 'AGENTE',
    status: 'ACTIVE',
    password: ''
  });

  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});

  /* ===================== RESET ===================== */
  useEffect(() => {
    if (!open) return;

    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        username: user.username || '',
        role: user.role || 'AGENTE',
        status: user.status || 'ACTIVE',
        password: ''
      });
    } else {
      setForm({
        name: '',
        email: '',
        username: '',
        role: 'AGENTE',
        status: 'ACTIVE',
        password: ''
      });
    }

    setTouched({});
    setErrors({});
  }, [user, open]);

  /* ===================== VALIDATION ===================== */
  const validate = useCallback(
    (values) => {
      const e = {};
      const passwordValue = (values.password || '').trim();

       if (!values.name.trim()) {
         e.name = 'O nome é obrigatório';
       }

       if (!values.email.trim()) {
         e.email = 'O e-mail é obrigatório';
       } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
         e.email = 'E-mail inválido';
       }

       if (!isEdit) {
         if (!passwordValue) {
           e.password = 'A senha é obrigatória';
         } else if (passwordValue.length < 6) {
           e.password = 'Mínimo 6 caracteres';
         }
       } else if (passwordValue && passwordValue.length < 6) {
           e.password = 'Mínimo 6 caracteres';
         }

       return e;
     },
    [isEdit]
  );

  useEffect(() => {
    setErrors(validate(form));
  }, [form, validate]);

  const isValid = useMemo(
    () => Object.keys(errors).length === 0,
    [errors]
  );

  /* ===================== HANDLERS ===================== */
  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmit = () => {
    const validation = validate(form);
    setErrors(validation);
    setTouched({
      name: true,
      email: true,
      password: true
    });

    if (Object.keys(validation).length > 0) return;

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      username: form.username?.trim(),
      role: form.role,
      status: form.status
    };

    const passwordValue = form.password.trim();
    if (!isEdit || passwordValue) {
      payload.password = passwordValue;
    }

    onSubmit?.(payload);
  };

  /* ===================== RENDER ===================== */
  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
       <DialogTitle>
        {isEdit ? 'Editar usuário' : 'Criar usuário'}
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="info">
             {isEdit
               ? 'Digite uma nova senha apenas se quiser substituir a atual. Deixe em branco para manter a atual.'
               : 'A senha inicial poderá ser alterada pelo usuário.'}
           </Alert>

           <TextField
             label="Nome completo"
             value={form.name}
             onChange={updateField('name')}
             onBlur={() => setTouched(p => ({ ...p, name: true }))}
             fullWidth
             required
             error={touched.name && !!errors.name}
             helperText={touched.name && errors.name}
           />

           <TextField
             label="E-mail"
             type="email"
             value={form.email}
             onChange={updateField('email')}
             onBlur={() => setTouched(p => ({ ...p, email: true }))}
             fullWidth
             required
             error={touched.email && !!errors.email}
             helperText={touched.email && errors.email}
           />

           <TextField
             label={isEdit ? 'Nova senha (opcional)' : 'Senha'}
             type="password"
             value={form.password}
             onChange={updateField('password')}
             onBlur={() => setTouched((p) => ({ ...p, password: true }))}
             fullWidth
             required={!isEdit}
             error={touched.password && !!errors.password}
             helperText={
               touched.password && errors.password
                 ? errors.password
                 : isEdit
                 ? 'Deixe em branco para manter a atual'
                 : 'Mínimo 6 caracteres'
             }
           />

           <FormControl fullWidth>
             <InputLabel id="role-label">Cargo</InputLabel>
             <Select
               labelId="role-label"
               label="Cargo"
               value={form.role}
               onChange={updateField('role')}
             >
               {roles.map((r) => (
                 <MenuItem key={r} value={r}>
                   {r}
                 </MenuItem>
               ))}
             </Select>
           </FormControl>

           <FormControl fullWidth>
             <InputLabel id="status-label">Estado</InputLabel>
             <Select
               labelId="status-label"
               label="Estado"
               value={form.status}
               onChange={updateField('status')}
             >
               <MenuItem value="ACTIVE">Ativo</MenuItem>
               <MenuItem value="PENDING">Pendente</MenuItem>
               <MenuItem value="ERROR">Erro</MenuItem>
               <MenuItem value="INACTIVE">Inativo</MenuItem>
             </Select>
           </FormControl>

          <FormControl fullWidth>
            <InputLabel id="status-label">Estado</InputLabel>
            <Select
              labelId="status-label"
              label="Estado"
              value={form.status}
              onChange={updateField('status')}
            >
              <MenuItem value="ACTIVE">Activo</MenuItem>
              <MenuItem value="INACTIVE">Inactivo</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </DialogContent>

       <DialogActions>
         <Button onClick={onClose} disabled={loading}>
           Cancelar
         </Button>

         <Button
           onClick={handleSubmit}
           variant="contained"
           disabled={loading || !isValid}
         >
           {loading
             ? 'Salvando…'
             : isEdit
             ? 'Salvar alterações'
             : 'Criar usuário'
         </Button>
       </DialogActions>
    </Dialog>
  );
};

export default UserFormModal;
