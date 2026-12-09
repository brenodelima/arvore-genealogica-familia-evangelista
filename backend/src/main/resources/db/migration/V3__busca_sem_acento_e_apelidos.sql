-- Vários apelidos por pessoa, separados por vírgula ("Zé, Zezinho").
ALTER TABLE pessoa ALTER COLUMN apelido SET DATA TYPE VARCHAR(300);

-- Nome e apelidos sem acento e em minúsculas, para a busca achar "Zé" digitando "Ze" (e o contrário).
-- O sistema mantém a coluna atualizada a cada cadastro ou alteração; aqui só se preenche o que já existe.
ALTER TABLE pessoa ADD COLUMN nome_busca VARCHAR(600);
UPDATE pessoa SET nome_busca = TRANSLATE(
    LOWER(nome_completo || ' ' || COALESCE(apelido, '')),
    'áàâãäåéèêëíìîïóòôõöúùûüçñý',
    'aaaaaaeeeeiiiiooooouuuucny');
