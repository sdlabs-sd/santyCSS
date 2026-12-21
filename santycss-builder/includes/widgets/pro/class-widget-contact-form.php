<?php namespace SCB\Widgets\Pro; use SCB\Widgets\Widget_Base; defined('ABSPATH')||exit;
class Contact_Form extends Widget_Base {
    public function get_type(): string     { return 'contact-form'; }
    public function get_title(): string    { return __('Contact Form','santycss-builder'); }
    public function get_icon(): string     { return '📮'; }
    public function get_category(): string { return 'interactive'; }
    public function get_tier(): string     { return 'free'; }
    public function get_controls(): array {
        return [
            $this->text('heading','Form Heading','Get In Touch'),
            $this->repeater('fields','Fields',[
                $this->text('label','Label','Name'),
                $this->select('type','Type',['text'=>'Text','email'=>'Email','tel'=>'Phone','textarea'=>'Textarea','select'=>'Select','checkbox'=>'Checkbox','number'=>'Number'],'text'),
                $this->toggle('required','Required',false),
                $this->text('placeholder','Placeholder','Enter your name'),
            ],[
                ['label'=>'Name','type'=>'text','required'=>true,'placeholder'=>'Your name'],
                ['label'=>'Email','type'=>'email','required'=>true,'placeholder'=>'your@email.com'],
                ['label'=>'Message','type'=>'textarea','required'=>false,'placeholder'=>'Your message…'],
            ]),
            $this->text('btn_text','Submit Button Text','Send Message'),
            $this->text('success_message','Success Message','Thanks! We will get back to you soon.'),
            $this->text('email_to','Send To (email)',''),
        ];
    }
    /** HMAC over the recipient so the submit handler only mails addresses an editor saved. */
    public static function sign_recipient(string $email): string {
        return hash_hmac('sha256', strtolower(trim($email)), wp_salt('nonce'));
    }

    public function render(array $s): void {
        $uid=uniqid('scf_');
        $heading=$s['heading']??'';
        if($heading!=='') echo '<h3 class="set-text-24 text-bold color-gray-900 add-margin-bottom-24">'.esc_html($heading).'</h3>';
        echo '<form class="scb-contact-form make-flex flex-column gap-16" id="'.esc_attr($uid).'" onsubmit="scbFormSubmit(event,this)" novalidate>';
        wp_nonce_field('scb_form','scb_form_nonce');
        $to=sanitize_email($s['email_to']??'');
        if(!is_email($to)) $to=get_option('admin_email');
        echo '<input type="hidden" name="scb_email_to" value="'.esc_attr($to).'">';
        echo '<input type="hidden" name="scb_email_sig" value="'.esc_attr(self::sign_recipient($to)).'">';
        echo '<input type="text" name="scb_hp" value="" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;">';
        $allowed=['text','email','tel','number','textarea','checkbox'];
        foreach($s['fields']??[] as $i=>$f){
            $label=(string)($f['label']??'');
            $type=in_array($f['type']??'text',$allowed,true)?$f['type']:'text';
            $req=!empty($f['required'])?' required':'';
            $ph=esc_attr($f['placeholder']??'');
            $id=esc_attr($uid.'_f'.$i);
            $name='field['.esc_attr($label!==''?$label:'Field '.($i+1)).']';
            echo '<div class="make-flex flex-column gap-4">';
            echo '<label for="'.$id.'" class="set-text-13 text-semibold color-gray-700">'.esc_html($label).($req?' <span style="color:#b91c1c;" aria-hidden="true">*</span>':'').'</label>';
            if($type==='textarea') echo '<textarea class="input" id="'.$id.'" name="'.$name.'" placeholder="'.$ph.'" rows="4"'.$req.'></textarea>';
            elseif($type==='checkbox') echo '<input type="checkbox" id="'.$id.'" name="'.$name.'" value="yes"'.$req.'>';
            else echo '<input class="input" id="'.$id.'" type="'.$type.'" name="'.$name.'" placeholder="'.$ph.'"'.$req.'>';
            echo '</div>';
        }
        echo '<div id="'.esc_attr($uid).'_msg" role="status" aria-live="polite"></div>';
        echo '<button type="submit" class="make-button style-primary size-large shape-rounded">'.esc_html($s['btn_text']??'Send').'</button>';
        echo '</form>';
        $success=wp_json_encode((string)($s['success_message']??'Thank you!'), JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);
        $error=wp_json_encode(__('Sorry, your message could not be sent. Please try again.','santycss-builder'), JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);
        $ajax=wp_json_encode(admin_url('admin-ajax.php'), JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);
        static $script_done=false;
        if(!$script_done){
            $script_done=true;
            echo '<script>function scbFormSubmit(e,form){e.preventDefault();if(!form.reportValidity())return;var msg=document.getElementById(form.id+"_msg"),btn=form.querySelector("[type=submit]"),ok=form.getAttribute("data-ok"),err=form.getAttribute("data-err");var data=new FormData(form);data.append("action","scb_form_submit");btn.disabled=true;fetch(form.getAttribute("data-ajax"),{method:"POST",body:data,credentials:"same-origin"}).then(function(r){return r.json();}).then(function(j){var d=document.createElement("div");if(j&&j.success){d.className="alert alert-success";d.textContent=ok;form.reset();}else{d.className="alert alert-danger";d.textContent=(j&&j.data&&j.data.message)||err;}msg.replaceChildren(d);}).catch(function(){var d=document.createElement("div");d.className="alert alert-danger";d.textContent=err;msg.replaceChildren(d);}).finally(function(){btn.disabled=false;});}</script>';
        }
        echo '<script>(function(f){f.setAttribute("data-ok",'.$success.');f.setAttribute("data-err",'.$error.');f.setAttribute("data-ajax",'.$ajax.');})(document.getElementById('.wp_json_encode($uid).'));</script>';
    }

    /** admin-ajax handler for scb_form_submit (logged-in and logged-out visitors). */
    public static function handle_submit(): void {
        if(!isset($_POST['scb_form_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['scb_form_nonce'])),'scb_form')){
            wp_send_json_error(['message'=>__('Your session expired. Reload the page and try again.','santycss-builder')],403);
        }
        if(!empty($_POST['scb_hp'])) wp_send_json_success(); // honeypot: pretend it worked
        $to=sanitize_email(wp_unslash($_POST['scb_email_to']??''));
        $sig=sanitize_text_field(wp_unslash($_POST['scb_email_sig']??''));
        if(!is_email($to) || !hash_equals(self::sign_recipient($to),$sig)){
            wp_send_json_error(['message'=>__('This form is misconfigured.','santycss-builder')],400);
        }
        // Basic rate limit: 5 submissions per IP per 10 minutes.
        $ip=preg_replace('/[^0-9a-f:.]/i','',$_SERVER['REMOTE_ADDR']??'');
        $key='scb_form_'.md5($ip);
        $n=(int)get_transient($key);
        if($n>=5) wp_send_json_error(['message'=>__('Too many messages. Please wait a few minutes.','santycss-builder')],429);
        set_transient($key,$n+1,10*MINUTE_IN_SECONDS);

        $fields=is_array($_POST['field']??null)?wp_unslash($_POST['field']):[];
        $lines=[];$reply='';
        foreach(array_slice($fields,0,30,true) as $label=>$value){
            $label=sanitize_text_field((string)$label);
            $value=sanitize_textarea_field(is_array($value)?implode(', ',$value):(string)$value);
            if($reply==='' && is_email($value)) $reply=$value;
            $lines[]=$label.":\n".mb_substr($value,0,5000)."\n";
        }
        if(!$lines) wp_send_json_error(['message'=>__('The form is empty.','santycss-builder')],400);
        $site=wp_specialchars_decode(get_bloginfo('name'),ENT_QUOTES);
        $subject=sprintf(__('[%s] New contact form message','santycss-builder'),$site);
        $headers=$reply?['Reply-To: '.$reply]:[];
        $body=implode("\n",$lines)."\n--\n".esc_url_raw(wp_get_referer()?:home_url());
        if(!wp_mail($to,$subject,$body,$headers)){
            wp_send_json_error(['message'=>__('The message could not be sent.','santycss-builder')],500);
        }
        wp_send_json_success();
    }
}
