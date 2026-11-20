CREATE OR REPLACE FUNCTION public.media_public_variant_v1(_module text,_record uuid,_role text,_variant text) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT a.id FROM public.media_assets a WHERE a.id=public.media_public_asset_v1(_module,_record,_role) AND a.variants ? _variant AND a.variants->_variant->>'path' IS NOT NULL AND a.variants->_variant->>'version'=a.asset_version::text
$$;
REVOKE ALL ON FUNCTION public.media_public_variant_v1(text,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.media_public_variant_v1(text,uuid,text,text) TO anon,authenticated,service_role;
COMMENT ON FUNCTION public.media_public_variant_v1(text,uuid,text,text) IS 'Approved eligible current-version variant lookup; absent historical variants fall back without rewriting legacy assets.';