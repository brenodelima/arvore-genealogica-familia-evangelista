-- De onde veio cada visita: o IP e o local aproximado que ele indica (cidade do provedor, não o endereço da pessoa).
-- Visitas gravadas antes desta versão ficam sem essas informações.
ALTER TABLE acesso ADD COLUMN ip VARCHAR(45);
ALTER TABLE acesso ADD COLUMN cidade VARCHAR(150);
ALTER TABLE acesso ADD COLUMN estado VARCHAR(100);
ALTER TABLE acesso ADD COLUMN pais VARCHAR(100);
