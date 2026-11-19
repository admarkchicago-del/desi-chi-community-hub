import { supabase } from "@/integrations/supabase/client";
import { installRecoveryIntentListener } from "@/lib/account/recoveryIntent";
installRecoveryIntentListener(supabase.auth as never);
