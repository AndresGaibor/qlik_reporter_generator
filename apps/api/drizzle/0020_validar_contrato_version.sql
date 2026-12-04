DO $$
DECLARE
  tipo text;
  nulabilidad text;
  predeterminado text;
BEGIN
  SELECT data_type, is_nullable, column_default
    INTO tipo, nulabilidad, predeterminado
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'automatizaciones_personales_qlik'
    AND column_name = 'contrato_version';

  IF tipo IS NULL THEN
    RAISE EXCEPTION 'Falta la columna contrato_version esperada por la migración 0015';
  END IF;

  IF tipo <> 'integer' OR nulabilidad <> 'YES' OR predeterminado IS NOT NULL THEN
    RAISE EXCEPTION
      'contrato_version incompatible: tipo=%, nullable=%, default=%',
      tipo, nulabilidad, predeterminado;
  END IF;
END $$;
